import Attendance from "../models/Attendance.js";
import Batch from "../models/Batch.js";
import Enrollment from "../models/Enrollment.js";
import Fee from "../models/Fee.js";
import Expense from "../models/Expense.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const TZ = "Asia/Dhaka";
const MONTH_RX = /^\d{4}-(0[1-9]|1[0-2])$/;
const currentMonth = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 7);

// Last `count` months ending at `month` (oldest first)
const monthsEndingAt = (month, count) => {
  const [y, m] = month.split("-").map(Number);
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    let mm = m - i;
    let yy = y;
    while (mm <= 0) {
      mm += 12;
      yy -= 1;
    }
    out.push(`${yy}-${String(mm).padStart(2, "0")}`);
  }
  return out;
};

// GET /api/reports?month=YYYY-MM  (admin)
export const centerReport = asyncHandler(async (req, res) => {
  const center = req.user.center;
  const month = req.query.month || currentMonth();
  if (!MONTH_RX.test(month)) throw new ApiError(400, "month must be YYYY-MM");

  const months = monthsEndingAt(month, 6);
  const dateFrom = `${month}-01`;
  const dateTo = `${month}-31`;

  const [
    feeMonth,
    methodAgg,
    trendAgg,
    expenseMonth,
    expenseTrendAgg,
    attAgg,
    sessionsByBatch,
    sessionCount,
    batches,
    enrolled,
    feeByBatch,
  ] = await Promise.all([
    Fee.aggregate([
      { $match: { center, month } },
      { $group: { _id: null, billed: { $sum: "$amount" }, collected: { $sum: "$paid" } } },
    ]),
    Fee.aggregate([
      { $match: { center, month } },
      { $unwind: "$payments" },
      { $group: { _id: "$payments.method", total: { $sum: "$payments.amount" }, count: { $sum: 1 } } },
    ]),
    Fee.aggregate([
      { $match: { center, month: { $in: months } } },
      { $group: { _id: "$month", billed: { $sum: "$amount" }, collected: { $sum: "$paid" } } },
    ]),
    Expense.aggregate([{ $match: { center, month } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Expense.aggregate([
      { $match: { center, month: { $in: months } } },
      { $group: { _id: "$month", total: { $sum: "$amount" } } },
    ]),
    Attendance.aggregate([
      { $match: { center, date: { $gte: dateFrom, $lte: dateTo } } },
      { $unwind: "$records" },
      { $group: { _id: { batch: "$batch", status: "$records.status" }, n: { $sum: 1 } } },
    ]),
    Attendance.aggregate([
      { $match: { center, date: { $gte: dateFrom, $lte: dateTo } } },
      { $group: { _id: "$batch", sessions: { $sum: 1 } } },
    ]),
    Attendance.countDocuments({ center, date: { $gte: dateFrom, $lte: dateTo } }),
    Batch.find({ center }).select("name isActive").sort({ name: 1 }),
    // Active students per batch (only active student records)
    Enrollment.aggregate([
      { $match: { center, status: "active" } },
      { $lookup: { from: "students", localField: "student", foreignField: "_id", as: "s" } },
      { $match: { "s.isActive": true } },
      { $group: { _id: "$batch", n: { $sum: 1 } } },
    ]),
    Fee.aggregate([
      { $match: { center, month } },
      { $group: { _id: "$batch", billed: { $sum: "$amount" }, collected: { $sum: "$paid" } } },
    ]),
  ]);

  const billed = feeMonth[0]?.billed || 0;
  const collected = feeMonth[0]?.collected || 0;
  const expenses = expenseMonth[0]?.total || 0;
  const expenseTrend = Object.fromEntries(expenseTrendAgg.map((e) => [e._id, e.total]));

  // Attendance per batch and in total (late counts as present)
  const attByBatch = {};
  let marked = 0;
  let present = 0;
  let absent = 0;
  let late = 0;
  attAgg.forEach((r) => {
    const key = String(r._id.batch);
    const b = (attByBatch[key] ||= { marked: 0, present: 0, absent: 0, late: 0 });
    b.marked += r.n;
    marked += r.n;
    if (r._id.status === "absent") {
      b.absent += r.n;
      absent += r.n;
    } else {
      b.present += r.n;
      present += r.n;
      if (r._id.status === "late") {
        b.late += r.n;
        late += r.n;
      }
    }
  });

  const sessions = Object.fromEntries(sessionsByBatch.map((s) => [String(s._id), s.sessions]));
  const students = Object.fromEntries(enrolled.map((s) => [String(s._id), s.n]));
  const feesByBatch = Object.fromEntries(feeByBatch.map((f) => [String(f._id), f]));
  const trendByMonth = Object.fromEntries(trendAgg.map((t) => [t._id, t]));

  const pct = (p, total) => (total ? Math.round((p / total) * 100) : null);

  const batchRows = batches
    .map((b) => {
      const id = String(b._id);
      const att = attByBatch[id] || { marked: 0, present: 0, absent: 0, late: 0 };
      const fee = feesByBatch[id] || { billed: 0, collected: 0 };
      return {
        batchId: b._id,
        name: b.name,
        isActive: b.isActive,
        students: students[id] || 0,
        sessions: sessions[id] || 0,
        marked: att.marked,
        present: att.present,
        absent: att.absent,
        late: att.late,
        percent: pct(att.present, att.marked),
        billed: fee.billed,
        collected: fee.collected,
        due: fee.billed - fee.collected,
      };
    })
    .filter((r) => r.isActive || r.students > 0 || r.sessions > 0 || r.billed > 0);

  res.json({
    success: true,
    month,
    fees: { billed, collected, outstanding: billed - collected, percent: pct(collected, billed) },
    profit: { expenses, net: collected - expenses },
    byMethod: methodAgg.map((m) => ({ method: m._id, total: m.total, count: m.count })).sort((a, b) => b.total - a.total),
    attendance: { sessions: sessionCount, marked, present, absent, late, percent: pct(present, marked) },
    trend: months.map((m) => ({
      month: m,
      billed: trendByMonth[m]?.billed || 0,
      collected: trendByMonth[m]?.collected || 0,
      expenses: expenseTrend[m] || 0,
    })),
    batches: batchRows,
  });
});
