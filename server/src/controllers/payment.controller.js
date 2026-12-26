import { Types } from "mongoose";
import PaymentRequest from "../models/PaymentRequest.js";
import Fee from "../models/Fee.js";
import Center from "../models/Center.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { PAYMENT_METHODS, normalizeTrx, payToOf, parentRequestView } from "../utils/payment.js";

const PHONE_RX = /^01\d{9}$/;
const TRX_RX = /^[A-Z0-9]{6,30}$/;
const METHOD_NAME = { bkash: "bKash", nagad: "Nagad" };

const validId = (id) => Types.ObjectId.isValid(String(id));

// POST /api/payments  { feeId, method, senderNumber, trxId }  (parent)
// The parent says "I sent the money". The fee is not changed until the center approves.
export const createPayment = asyncHandler(async (req, res) => {
  const { feeId, method } = req.body;
  if (!validId(feeId)) throw new ApiError(400, "Invalid fee");
  if (!PAYMENT_METHODS.includes(method)) throw new ApiError(400, "method must be bkash or nagad");

  const senderNumber = String(req.body.senderNumber ?? "").trim();
  if (!PHONE_RX.test(senderNumber)) throw new ApiError(400, "Enter the 11-digit number you paid from, for example 01712345678");
  const trxId = normalizeTrx(req.body.trxId);
  if (!TRX_RX.test(trxId)) throw new ApiError(400, "Enter the TrxID from your bKash/Nagad message (6 to 30 letters and numbers)");

  const fee = await Fee.findOne({ _id: feeId, center: req.user.center }).populate("student", "name parents");
  if (!fee || !fee.student) throw new ApiError(404, "Fee not found");
  if (!fee.student.parents.some((p) => String(p) === String(req.user._id))) {
    throw new ApiError(403, "This is not your child");
  }

  const due = fee.amount - fee.paid;
  if (due <= 0) throw new ApiError(400, "This fee is already fully paid");

  const center = await Center.findById(req.user.center).select("bkashNumber bkashType nagadNumber nagadType");
  const to = payToOf(center)[method];
  if (!to) throw new ApiError(400, `Your center has not added a ${METHOD_NAME[method]} number yet. Please pay at the center.`);

  if (await PaymentRequest.exists({ center: req.user.center, method, trxId, holdsTrx: true })) {
    throw new ApiError(409, "This TrxID is already sent for checking.");
  }
  if (await PaymentRequest.exists({ fee: fee._id, status: "pending" })) {
    throw new ApiError(409, "A payment for this fee is already waiting for the center to check.");
  }
  const wasDeclined = Boolean(await PaymentRequest.exists({ center: req.user.center, method, trxId, status: "declined" }));

  try {
    const request = await PaymentRequest.create({
      center: req.user.center,
      fee: fee._id,
      student: fee.student._id,
      parent: req.user._id,
      amount: due,
      method,
      receiverNumber: to.number,
      receiverType: to.type,
      senderNumber,
      trxId,
      wasDeclined,
    });
    res.status(201).json({ success: true, request: parentRequestView(request) });
  } catch (err) {
    // Another request with the same fee or TrxID was saved at the same moment
    if (err?.code === 11000) throw new ApiError(409, "This payment was just sent. Check your pending payment.");
    throw err;
  }
});

// DELETE /api/payments/:id  (parent cancels their own pending request)
export const cancelPayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new ApiError(400, "Invalid payment request");

  const request = await PaymentRequest.findOneAndUpdate(
    { _id: id, center: req.user.center, parent: req.user._id, status: "pending" },
    { $set: { status: "cancelled", holdsTrx: false } },
    { new: true }
  );
  if (!request) {
    const existing = await PaymentRequest.findOne({ _id: id, center: req.user.center }).select("status parent");
    if (!existing) throw new ApiError(404, "Payment request not found");
    if (String(existing.parent) !== String(req.user._id)) throw new ApiError(403, "This is not your request");
    throw new ApiError(409, `This request is already ${existing.status}`);
  }
  res.json({ success: true, request: parentRequestView(request) });
});

// GET /api/payments?status=pending  (admin)  -> requests of the center, newest first
export const listPayments = asyncHandler(async (req, res) => {
  const status = req.query.status || "pending";
  if (!["pending", "approved", "declined", "cancelled", "all"].includes(status)) {
    throw new ApiError(400, "Invalid status");
  }
  const filter = { center: req.user.center };
  if (status !== "all") filter.status = status;

  const requests = await PaymentRequest.find(filter)
    .select("-holdsTrx -__v")
    .populate("student", "name studentId phone")
    .populate("parent", "name phone")
    .populate("fee", "month amount paid status")
    .sort({ createdAt: status === "pending" ? 1 : -1 })
    .limit(200);

  res.json({ success: true, count: requests.length, requests });
});

// GET /api/payments/pending-count  (admin) -> number for the Fees menu badge
export const pendingCount = asyncHandler(async (req, res) => {
  const count = await PaymentRequest.countDocuments({ center: req.user.center, status: "pending" });
  res.json({ success: true, count });
});

// PATCH /api/payments/:id/approve  { amount }  (admin)
// The admin checks the bKash/Nagad account and enters the amount that really arrived.
export const approvePayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new ApiError(400, "Invalid payment request");
  const amount = Math.round(Number(req.body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, "amount must be a positive number");

  // Claim the request first: only one approval can win, even with two clicks or two admins
  const request = await PaymentRequest.findOneAndUpdate(
    { _id: id, center: req.user.center, status: "pending" },
    { $set: { status: "approved", reviewedBy: req.user._id, reviewedAt: new Date(), recordedAmount: amount } },
    { new: true }
  ).select("-holdsTrx -__v");

  if (!request) {
    const existing = await PaymentRequest.findOne({ _id: id, center: req.user.center }).select("status");
    if (!existing) throw new ApiError(404, "Payment request not found");
    throw new ApiError(409, `This request is already ${existing.status}`);
  }

  // Add the payment to the fee only if it fits, in one atomic update
  const fee = await Fee.findOneAndUpdate(
    {
      _id: request.fee,
      center: req.user.center,
      $expr: { $lte: [{ $add: ["$paid", amount] }, "$amount"] },
    },
    {
      $inc: { paid: amount },
      $push: {
        payments: { amount, method: request.method, note: `TrxID ${request.trxId}`, receivedBy: req.user._id },
      },
    },
    { new: true }
  );

  if (!fee) {
    // Put the request back to pending so the admin can handle it again (for example: pay cash, then decline it)
    await PaymentRequest.updateOne(
      { _id: request._id, status: "approved", recordedAmount: amount },
      { $set: { status: "pending" }, $unset: { reviewedBy: "", reviewedAt: "", recordedAmount: "" } }
    );
    const current = await Fee.findOne({ _id: request.fee, center: req.user.center }).select("amount paid");
    if (!current) throw new ApiError(404, "The fee for this request no longer exists");
    const remaining = current.amount - current.paid;
    if (remaining <= 0) {
      throw new ApiError(409, "This fee is already fully paid. It may have been paid in cash. Decline this request.");
    }
    throw new ApiError(400, `Amount is more than the remaining due (${remaining}). Enter a smaller amount.`);
  }

  const status = fee.paid >= fee.amount ? "paid" : fee.paid > 0 ? "partial" : "due";
  if (fee.status !== status) {
    await Fee.updateOne({ _id: fee._id, paid: fee.paid }, { $set: { status } });
    fee.status = status;
  }

  res.json({
    success: true,
    request,
    fee: { _id: fee._id, amount: fee.amount, paid: fee.paid, status: fee.status },
  });
});

// PATCH /api/payments/:id/decline  { reason }  (admin)
// The plan and the fee stay as they are. The reason is shown to the parent.
export const declinePayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new ApiError(400, "Invalid payment request");
  const reason = String(req.body.reason ?? "").trim();
  if (!reason) throw new ApiError(400, "Write a reason so the parent knows why");
  if (reason.length > 300) throw new ApiError(400, "Reason must be 300 characters or less");

  const request = await PaymentRequest.findOneAndUpdate(
    { _id: id, center: req.user.center, status: "pending" },
    { $set: { status: "declined", reason, holdsTrx: false, reviewedBy: req.user._id, reviewedAt: new Date() } },
    { new: true }
  ).select("-holdsTrx -__v");

  if (!request) {
    const existing = await PaymentRequest.findOne({ _id: id, center: req.user.center }).select("status");
    if (!existing) throw new ApiError(404, "Payment request not found");
    throw new ApiError(409, `This request is already ${existing.status}`);
  }
  res.json({ success: true, request });
});
