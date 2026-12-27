import Attendance from "../models/Attendance.js";
import Batch from "../models/Batch.js";
import Enrollment from "../models/Enrollment.js";
import Expense from "../models/Expense.js";
import Fee from "../models/Fee.js";
import TeacherAttendance from "../models/TeacherAttendance.js";
import User from "../models/User.js";
import { getUsage } from "../utils/planLimits.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createTtlCache } from "../utils/ttlCache.js";

// The admin home data is cached for 30 seconds per center.
// A page visit inside that window is answered from memory, with no database queries.
const DASHBOARD_CACHE_MS = 30 * 1000;
const adminCache = createTtlCache(DASHBOARD_CACHE_MS);

const TZ = "Asia/Dhaka";
const dayKey = (d) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
const weekdayKey = (d) =>
  d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }).toLowerCase(); // "sat"

const parentPhone = (student) => student?.parents?.[0]?.phone || null;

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

const studentWithParents = {
  path: "student",
  select: "name studentId parents",
  populate: { path: "parents", select: "name phone" },
};

// Clears the cached admin home data: one center, or all centers when no center is given
export const clearAdminDashboardCache = (center) => {
  if (center) adminCache.del(String(center));
  else adminCache.clear();
};

// Collects the admin home data from the database
const buildAdminDashboard = async (center) => {
  const now = new Date();
  const today = dayKey(now);
  const month = today.slice(0, 7);
  const todayKey = weekdayKey(now);

  // The last 7 days, oldest first (Bangladesh time)
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(dayKey(new Date(now.getTime() - i * 86400000)));

  const since = new Date(now.getTime() - 8 * 86400000);
  const overdueFilter = { center, status: { $ne: "paid" }, month: { $lt: month } };
  const trendMonths = monthsEndingAt(month, 6);

  const [
    usage,
    payments,
    monthFees,
    overdueDocs,
    overdueCount,
    teachers,
    teacherDoc,
    classes,
    attendance,
    attWeek,
    feeTrendAgg,
    expenseTrendAgg,
  ] = await Promise.all([
      getUsage(center),
      // Money received per day (for the 7-day chart)
      Fee.aggregate([
        { $match: { center, "payments.paidAt": { $gte: since } } },
        { $unwind: "$payments" },
        { $match: { "payments.paidAt": { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$payments.paidAt", timezone: TZ } },
            total: { $sum: "$payments.amount" },
          },
        },
      ]),
      // This month's dues: billed vs collected
      Fee.aggregate([
        { $match: { center, month } },
        { $group: { _id: null, billed: { $sum: "$amount" }, collected: { $sum: "$paid" } } },
      ]),
      Fee.find(overdueFilter)
        .sort({ month: 1, createdAt: 1 })
        .limit(5)
        .populate("batch", "name")
        .populate(studentWithParents),
      Fee.countDocuments(overdueFilter),
      User.find({ center, role: "teacher", isActive: true }).select("name phone").sort({ name: 1 }),
      TeacherAttendance.findOne({ center, date: today }).populate("records.teacher", "name phone"),
      Batch.find({ center, isActive: true, days: todayKey })
        .select("name subject days startTime endTime teacher slots")
        .populate("teacher", "name")
        .populate("slots.teacher", "name"),
      Attendance.find({ center, date: today }).select("records.status"),
      // Student attendance per day for the 7-day chart (late counts as present)
      Attendance.aggregate([
        { $match: { center, date: { $gte: days[0] } } },
        { $unwind: "$records" },
        {
          $group: {
            _id: "$date",
            marked: { $sum: 1 },
            present: { $sum: { $cond: [{ $ne: ["$records.status", "absent"] }, 1, 0] } },
          },
        },
      ]),
      // Fee income per month for the income vs expenses chart (last 6 months)
      Fee.aggregate([
        { $match: { center, month: { $in: trendMonths } } },
        { $group: { _id: "$month", income: { $sum: "$paid" } } },
      ]),
      // Expenses per month for the income vs expenses chart (last 6 months)
      Expense.aggregate([
        { $match: { center, month: { $in: trendMonths } } },
        { $group: { _id: "$month", expenses: { $sum: "$amount" } } },
      ]),
    ]);

  const byDay = Object.fromEntries(payments.map((p) => [p._id, p.total]));
  const last7 = days.map((date) => ({ date, total: byDay[date] || 0 }));

  const attByDay = Object.fromEntries(attWeek.map((d) => [d._id, d]));
  const last7Attendance = days.map((date) => {
    const a = attByDay[date];
    const marked = a?.marked || 0;
    const present = a?.present || 0;
    return { date, marked, present, percent: marked ? Math.round((present / marked) * 100) : null };
  });

  const billed = monthFees[0]?.billed || 0;
  const collected = monthFees[0]?.collected || 0;

  const incomeByMonth = Object.fromEntries(feeTrendAgg.map((t) => [t._id, t.income]));
  const expenseByMonth = Object.fromEntries(expenseTrendAgg.map((t) => [t._id, t.expenses]));
  const trend = trendMonths.map((m) => ({
    month: m,
    income: incomeByMonth[m] || 0,
    expenses: expenseByMonth[m] || 0,
  }));

  // Teacher attendance today (late counts as present)
  const absentTeachers = [];
  let markedTeachers = 0;
  teacherDoc?.records.forEach((r) => {
    if (!r.teacher) return;
    markedTeachers++;
    if (r.status === "absent") {
      absentTeachers.push({ teacherId: r.teacher._id, name: r.teacher.name, phone: r.teacher.phone });
    }
  });
  const presentTeachers = markedTeachers - absentTeachers.length;

  // Student attendance today (late counts as present)
  let markedStudents = 0;
  let presentStudents = 0;
  attendance.forEach((a) =>
    a.records.forEach((r) => {
      markedStudents++;
      if (r.status !== "absent") presentStudents++;
    })
  );

  // Classes scheduled today, in time order
  const classesToday = [];
  classes.forEach((b) => {
    if (b.slots?.length) {
      b.slots.forEach((s) => {
        const daysOfSlot = s.days?.length ? s.days : b.days || [];
        if (!daysOfSlot.includes(todayKey)) return;
        classesToday.push({
          id: `${b._id}-${s._id}`,
          batchId: b._id,
          name: b.name,
          subject: s.subject || b.subject || "",
          teacher: s.teacher?.name || "",
          startTime: s.startTime,
          endTime: s.endTime,
        });
      });
    } else if (b.startTime && b.endTime) {
      classesToday.push({
        id: String(b._id),
        batchId: b._id,
        name: b.name,
        subject: b.subject || "",
        teacher: b.teacher?.name || "",
        startTime: b.startTime,
        endTime: b.endTime,
      });
    }
  });
  classesToday.sort((a, b) => a.startTime.localeCompare(b.startTime));

  return {
    today,
    activeStudents: usage.count,
    plan: { name: usage.plan, limit: usage.limit },
    fees: { month, billed, collected, outstanding: billed - collected },
    trend,
    last7,
    last7Attendance,
    teachers: {
      total: teachers.length,
      marked: markedTeachers,
      present: presentTeachers,
      percent: markedTeachers ? Math.round((presentTeachers / markedTeachers) * 100) : null,
      absent: absentTeachers,
    },
    students: {
      marked: markedStudents,
      present: presentStudents,
      percent: markedStudents ? Math.round((presentStudents / markedStudents) * 100) : null,
    },
    todayClasses: classesToday.slice(0, 8),
    overdue: {
      count: overdueCount,
      items: overdueDocs.map((f) => ({
        feeId: f._id,
        name: f.student?.name,
        batch: f.batch?.name,
        month: f.month,
        remaining: f.amount - f.paid,
        phone: parentPhone(f.student),
      })),
    },
  };
};

// GET /api/dashboard/admin
export const adminDashboard = asyncHandler(async (req, res) => {
  const key = String(req.user.center);
  let data = adminCache.get(key);
  if (!data) {
    data = await buildAdminDashboard(req.user.center);
    adminCache.set(key, data);
  }
  res.json({ success: true, ...data });
});

// GET /api/dashboard/teacher
// The teacher's own batches, students, today's classes and today's attendance status
export const teacherDashboard = asyncHandler(async (req, res) => {
  const center = req.user.center;
  const now = new Date();
  const today = dayKey(now);
  const todayKey = weekdayKey(now);
  const myId = req.user._id;

  const batches = await Batch.find({ center, ...Batch.teacherFilter(myId) })
    .populate("teacher", "name phone")
    .populate("slots.teacher", "name phone")
    .sort({ createdAt: -1 });

  const batchIds = batches.map((b) => b._id);
  const [enrollments, attendanceDocs] = await Promise.all([
    Enrollment.find({ batch: { $in: batchIds }, status: "active" })
      .select("batch student")
      .populate({ path: "student", select: "isActive" }),
    Attendance.find({ batch: { $in: batchIds }, date: today }).select("batch records.status"),
  ]);

  // Active students per batch, and unique students across all my batches
  const countByBatch = {};
  const uniqueStudents = new Set();
  enrollments.forEach((e) => {
    if (!e.student?.isActive) return;
    const key = String(e.batch);
    countByBatch[key] = (countByBatch[key] || 0) + 1;
    uniqueStudents.add(String(e.student._id));
  });

  // Attendance already taken today, per batch
  const attendanceToday = {};
  attendanceDocs.forEach((a) => {
    const id = String(a.batch);
    const total = a.records.length;
    const absent = a.records.filter((r) => r.status === "absent").length;
    attendanceToday[id] = { total, present: total - absent, absent };
  });

  // My classes today, in time order
  const classesToday = [];
  batches.forEach((b) => {
    const mine = b.slots.filter((s) => String(s.teacher?._id || s.teacher) === String(myId));
    if (mine.length) {
      mine.forEach((s) => {
        const days = s.days?.length ? s.days : b.days || [];
        if (!days.includes(todayKey)) return;
        classesToday.push({
          id: `${b._id}-${s._id}`,
          batchId: b._id,
          name: b.name,
          subject: s.subject || b.subject || "",
          startTime: s.startTime,
          endTime: s.endTime,
          studentCount: countByBatch[String(b._id)] || 0,
          attendance: attendanceToday[String(b._id)] || null,
        });
      });
    } else if (
      b.slots.length === 0 &&
      String(b.teacher?._id || b.teacher) === String(myId) &&
      (b.days || []).includes(todayKey) &&
      b.startTime &&
      b.endTime
    ) {
      classesToday.push({
        id: String(b._id),
        batchId: b._id,
        name: b.name,
        subject: b.subject || "",
        startTime: b.startTime,
        endTime: b.endTime,
        studentCount: countByBatch[String(b._id)] || 0,
        attendance: attendanceToday[String(b._id)] || null,
      });
    }
  });
  classesToday.sort((a, b) => a.startTime.localeCompare(b.startTime));

  res.json({
    success: true,
    today,
    totals: {
      batches: batches.length,
      students: uniqueStudents.size,
      classesToday: classesToday.length,
      classesTaken: classesToday.filter((c) => c.attendance).length,
      absentToday: Object.values(attendanceToday).reduce((sum, a) => sum + a.absent, 0),
    },
    classesToday,
    batches: batches.map((b) => ({
      ...b.toObject(),
      studentCount: countByBatch[String(b._id)] || 0,
      attendance: attendanceToday[String(b._id)] || null,
    })),
  });
});
