import { Types } from "mongoose";
import Fee from "../models/Fee.js";
import Enrollment from "../models/Enrollment.js";
import Student from "../models/Student.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const MONTH_RX = /^\d{4}-(0[1-9]|1[0-2])$/;
const METHODS = ["cash", "bkash", "nagad", "bank", "other"];

const statusFor = (fee) => (fee.paid >= fee.amount ? "paid" : fee.paid > 0 ? "partial" : "due");

// /api/fees/generate
// Creates a due for every active enrollment of an active (not deactivated) student.
export const generateFees = asyncHandler(async (req, res) => {
  const { month } = req.body;
  if (!month || !MONTH_RX.test(month)) throw new ApiError(400, "month must be YYYY-MM");

  const activeStudents = await Student.find({ center: req.user.center, isActive: true }).distinct("_id");
  const enrollments = await Enrollment.find({
    center: req.user.center,
    status: "active",
    student: { $in: activeStudents },
  });

  if (enrollments.length === 0) {
    return res.json({ success: true, created: 0, skipped: 0, message: "No active enrollments" });
  }

  const result = await Fee.bulkWrite(
    enrollments.map((e) => ({
      updateOne: {
        filter: { enrollment: e._id, month },
        update: {
          $setOnInsert: {
            center: req.user.center,
            student: e.student,
            batch: e.batch,
            enrollment: e._id,
            month,
            amount: e.monthlyFee,
            paid: 0,
            status: "due",
          },
        },
        upsert: true,
      },
    }))
  );

  const created = result.upsertedCount;
  res.status(201).json({ success: true, created, skipped: enrollments.length - created });
});

//  /api/fees?month=2026-10&status=due&batchId=...&page=&limit=
//  Without `page`, all matching fees are returned. Totals always cover every matching fee.
export const listFees = asyncHandler(async (req, res) => {
  const { month, status, batchId } = req.query;
  const filter = { center: req.user.center };
  const match = { center: req.user.center };

  if (month) {
    if (!MONTH_RX.test(month)) throw new ApiError(400, "month must be YYYY-MM");
    filter.month = month;
    match.month = month;
  }
  if (status) {
    if (!["due", "partial", "paid"].includes(status)) throw new ApiError(400, "Invalid status");
    filter.status = status;
    match.status = status;
  }
  if (batchId) {
    if (!/^[a-f\d]{24}$/i.test(String(batchId))) throw new ApiError(400, "Invalid batch");
    filter.batch = batchId;
    match.batch = new Types.ObjectId(String(batchId));
  }

  const paged = req.query.page !== undefined;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const query = Fee.find(filter)
    .populate("student", "studentId name phone")
    .populate("batch", "name")
    .sort({ month: -1, createdAt: -1 });
  if (paged) query.skip((page - 1) * limit).limit(limit);

  const [fees, total, agg] = await Promise.all([
    query,
    Fee.countDocuments(filter),
    Fee.aggregate([
      { $match: match },
      { $group: { _id: null, billed: { $sum: "$amount" }, collected: { $sum: "$paid" } } },
    ]),
  ]);

  const totals = {
    billed: agg[0]?.billed || 0,
    collected: agg[0]?.collected || 0,
    outstanding: (agg[0]?.billed || 0) - (agg[0]?.collected || 0),
  };

  res.json({
    success: true,
    count: fees.length,
    total,
    page: paged ? page : 1,
    pages: paged ? Math.max(1, Math.ceil(total / limit)) : 1,
    totals,
    fees,
  });
});

//  /api/fees/:id/pay
// One atomic update: the payment is added only when the new total does not pass the fee amount.
// Two payments at the same instant can never overpay a fee.
export const recordPayment = asyncHandler(async (req, res) => {
  const { method = "cash", note } = req.body;
  const amount = Math.round(Number(req.body.amount) * 100) / 100;

  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, "amount must be a positive number");
  if (!METHODS.includes(method)) throw new ApiError(400, `method must be one of: ${METHODS.join(", ")}`);

  const fee = await Fee.findOneAndUpdate(
    {
      _id: req.params.id,
      center: req.user.center,
      $expr: { $lte: [{ $add: ["$paid", amount] }, "$amount"] },
    },
    {
      $inc: { paid: amount },
      $push: { payments: { amount, method, note, receivedBy: req.user._id } },
    },
    { new: true }
  );

  if (!fee) {
    const existing = await Fee.findOne({ _id: req.params.id, center: req.user.center }).select("amount paid");
    if (!existing) throw new ApiError(404, "Fee not found");
    const remaining = existing.amount - existing.paid;
    if (remaining <= 0) throw new ApiError(400, "This fee is already fully paid");
    throw new ApiError(400, `Amount exceeds remaining due (${remaining})`);
  }

  // Status is derived from paid. Only write it if no other payment changed "paid" since (keeps it correct).
  const status = statusFor(fee);
  if (fee.status !== status) {
    await Fee.updateOne({ _id: fee._id, paid: fee.paid }, { $set: { status } });
    fee.status = status;
  }

  res.json({ success: true, fee });
});

//  /api/fees/:id/receipt?payment=INDEX  (INDEX defaults to the last payment)
export const getReceipt = asyncHandler(async (req, res) => {
  const fee = await Fee.findOne({ _id: req.params.id, center: req.user.center })
    .populate("student", "studentId name")
    .populate("batch", "name subject")
    .populate("payments.receivedBy", "name")
    .populate("center", "name phone address");

  if (!fee) throw new ApiError(404, "Fee not found");
  if (fee.payments.length === 0) throw new ApiError(400, "This fee has no payments yet");

  const raw = req.query.payment;
  const index = raw === undefined || raw === "" ? fee.payments.length - 1 : Number(raw);
  if (!Number.isInteger(index) || index < 0 || index >= fee.payments.length) {
    throw new ApiError(400, "Invalid payment");
  }
  const payment = fee.payments[index];

  res.json({
    success: true,
    receipt: {
      number: `RCPT-${String(fee._id).slice(-6).toUpperCase()}-${index + 1}`,
      center: fee.center,
      student: fee.student,
      batch: fee.batch,
      month: fee.month,
      payment: {
        amount: payment.amount,
        method: payment.method,
        note: payment.note || "",
        paidAt: payment.paidAt,
        receivedBy: payment.receivedBy?.name || null,
      },
      fee: {
        amount: fee.amount,
        paid: fee.paid,
        due: fee.amount - fee.paid,
        status: fee.status,
      },
    },
  });
});

//  /api/fees/student/:studentId
// Admin: any student in the center. Parent: only their own children.
export const studentFees = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.studentId, center: req.user.center });
  if (!student) throw new ApiError(404, "Student not found");

  if (req.user.role === "parent" && !student.parents.some((p) => String(p) === String(req.user._id))) {
    throw new ApiError(403, "This is not your child");
  }

  const fees = await Fee.find({ center: req.user.center, student: student._id })
    .populate("batch", "name subject")
    .sort({ month: -1 });

  const totalDue = fees.reduce((sum, f) => sum + (f.amount - f.paid), 0);

  res.json({ success: true, totalDue, count: fees.length, fees });
});
