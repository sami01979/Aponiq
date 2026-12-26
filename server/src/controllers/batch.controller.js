import Batch, { DAY_KEYS } from "../models/Batch.js";
import Student from "../models/Student.js";
import User from "../models/User.js";
import Enrollment from "../models/Enrollment.js";
import Attendance from "../models/Attendance.js";
import Exam from "../models/Exam.js";
import Fee from "../models/Fee.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { activeStudentIds } from "../utils/roster.js";
import { withCenterLock } from "../utils/lock.js";
import { assertCanAddBatch } from "../utils/planLimits.js";

const TZ = "Asia/Dhaka";
const dhakaDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const round1 = (n) => Math.round(n * 10) / 10;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const checkTeacher = async (teacherId, center) => {
  if (!teacherId) return;
  const t = await User.findOne({ _id: teacherId, center, role: "teacher" });
  if (!t) throw new ApiError(400, "Invalid teacher");
};

// Loads a batch in the user's center. Teachers can only open batches they teach.
const loadBatch = async (req) => {
  const batch = await Batch.findOne({ _id: req.params.id, center: req.user.center });
  if (!batch) throw new ApiError(404, "Batch not found");
  if (req.user.role === "teacher" && !batch.hasTeacher(req.user._id)) {
    throw new ApiError(403, "This is not your batch");
  }
  return batch;
};

// Highest roll ever used in the batch + 1 (rolls of students who left are not reused)
const nextRoll = async (batchId) => {
  const last = await Enrollment.findOne({ batch: batchId, roll: { $exists: true } })
    .sort({ roll: -1 })
    .select("roll");
  return (last?.roll || 0) + 1;
};

// POST /api/batches
export const createBatch = asyncHandler(async (req, res) => {
  const { name, subject, teacher, days, startTime, endTime, monthlyFee } = req.body;
  if (!name) throw new ApiError(400, "name is required");
  await checkTeacher(teacher, req.user.center);
  if (startTime && !HHMM.test(startTime)) throw new ApiError(400, "startTime must be HH:MM");
  if (endTime && !HHMM.test(endTime)) throw new ApiError(400, "endTime must be HH:MM");
  if (startTime && endTime && toMin(endTime) <= toMin(startTime)) {
    throw new ApiError(400, "The end time must be after the start time");
  }

  // The lock keeps the plan check and the insert together, so two requests
  // cannot both pass the batch limit at the same time
  let batch;
  await withCenterLock(req.user.center, async () => {
    await assertCanAddBatch(req.user.center);
    batch = await Batch.create({
      center: req.user.center,
      name,
      subject,
      teacher: teacher || undefined,
      days,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      monthlyFee,
    });
  });
  res.status(201).json({ success: true, batch });
});

// DELETE /api/batches/:id  -> permanent; also removes the batch's enrollments, fees, attendance and exams
export const deleteBatch = asyncHandler(async (req, res) => {
  const center = req.user.center;
  const batch = await Batch.findOne({ _id: req.params.id, center });
  if (!batch) throw new ApiError(404, "Batch not found");

  const id = batch._id;
  // Delete the batch last. If a step fails, the batch still exists and another delete finishes the cleanup.
  await Promise.all([
    Enrollment.deleteMany({ center, batch: id }),
    Fee.deleteMany({ center, batch: id }),
    Attendance.deleteMany({ center, batch: id }),
    Exam.deleteMany({ center, batch: id }),
  ]);
  await batch.deleteOne();

  res.json({ success: true });
});

// GET /api/batches
export const listBatches = asyncHandler(async (req, res) => {
  const filter = { center: req.user.center };
  if (req.user.role === "teacher") Object.assign(filter, Batch.teacherFilter(req.user._id));

  const batches = await Batch.find(filter)
    .populate("teacher", "name phone")
    .populate("slots.teacher", "name phone")
    .sort({ createdAt: -1 });

  const counts = await Enrollment.aggregate([
    { $match: { batch: { $in: batches.map((b) => b._id) }, status: "active" } },
    { $lookup: { from: "students", localField: "student", foreignField: "_id", as: "studentDoc" } },
    { $match: { "studentDoc.isActive": true } },
    { $group: { _id: "$batch", n: { $sum: 1 } } },
  ]);
  const countByBatch = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));

  res.json({
    success: true,
    count: batches.length,
    batches: batches.map((b) => ({ ...b.toObject(), studentCount: countByBatch[String(b._id)] || 0 })),
  });
});

// GET /api/batches/:id  -> batch, timetable and the numbers for the batch page
export const getBatch = asyncHandler(async (req, res) => {
  const batch = await loadBatch(req);
  await batch.populate([
    { path: "teacher", select: "name phone" },
    { path: "slots.teacher", select: "name phone" },
  ]);

  const today = dhakaDay();
  const month = today.slice(0, 7);
  const since = dhakaDay(new Date(Date.now() - 30 * 86400000));
  const isAdmin = req.user.role === "admin";

  const [studentCount, attendanceDocs, exams, feeAgg] = await Promise.all([
    activeStudentIds(req.user.center, batch._id).then((ids) => ids.length),
    Attendance.find({ batch: batch._id, date: { $gte: since } }).select("date records.status"),
    Exam.find({ batch: batch._id }).sort({ date: -1, createdAt: -1 }).limit(5).select("name date totalMarks results"),
    isAdmin
      ? Fee.aggregate([
          { $match: { batch: batch._id, month } },
          { $group: { _id: null, billed: { $sum: "$amount" }, collected: { $sum: "$paid" } } },
        ])
      : Promise.resolve([]),
  ]);

  // Attendance over the last 30 days (late counts as present)
  let present = 0;
  let total = 0;
  attendanceDocs.forEach((a) =>
    a.records.forEach((r) => {
      total++;
      if (r.status !== "absent") present++;
    })
  );

  const todayDoc = attendanceDocs.find((a) => a.date === today);
  const todayCounts = todayDoc
    ? {
        present: todayDoc.records.filter((r) => r.status === "present").length,
        late: todayDoc.records.filter((r) => r.status === "late").length,
        absent: todayDoc.records.filter((r) => r.status === "absent").length,
        total: todayDoc.records.length,
      }
    : null;

  const billed = feeAgg[0]?.billed || 0;
  const collected = feeAgg[0]?.collected || 0;

  res.json({
    success: true,
    batch,
    stats: {
      studentCount,
      attendance: {
        daysTaken: attendanceDocs.length,
        ratePercent: total ? Math.round((present / total) * 100) : null,
        today: todayCounts,
      },
      exams: exams.map((e) => {
        const graded = e.results.filter((r) => !r.absent && r.marks !== null && r.marks !== undefined);
        return {
          _id: e._id,
          name: e.name,
          date: e.date,
          totalMarks: e.totalMarks,
          gradedCount: graded.length,
          averagePercent: graded.length
            ? round1((graded.reduce((s, r) => s + r.marks, 0) / graded.length / e.totalMarks) * 100)
            : null,
        };
      }),
      fees: isAdmin ? { month, billed, collected, outstanding: billed - collected } : null,
    },
  });
});

// PATCH /api/batches/:id
export const updateBatch = asyncHandler(async (req, res) => {
  const batch = await Batch.findOne({ _id: req.params.id, center: req.user.center });
  if (!batch) throw new ApiError(404, "Batch not found");

  const { name, subject, teacher, days, startTime, endTime, monthlyFee, isActive } = req.body;
  if (teacher !== undefined) await checkTeacher(teacher, req.user.center);

  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, "name cannot be empty");
    batch.name = name;
  }
  if (subject !== undefined) batch.subject = subject;
  if (teacher !== undefined) batch.teacher = teacher || undefined;
  if (days !== undefined) batch.days = days;
  if (startTime !== undefined) batch.startTime = startTime || undefined;
  if (endTime !== undefined) batch.endTime = endTime || undefined;

  // Keep the batch window valid, and keep the existing periods inside it
  if (batch.startTime && !HHMM.test(batch.startTime)) throw new ApiError(400, "startTime must be HH:MM");
  if (batch.endTime && !HHMM.test(batch.endTime)) throw new ApiError(400, "endTime must be HH:MM");
  if (batch.startTime && batch.endTime && toMin(batch.endTime) <= toMin(batch.startTime)) {
    throw new ApiError(400, "The end time must be after the start time");
  }
  if (batch.startTime && batch.endTime) {
    batch.slots.forEach((s) => {
      if (toMin(s.startTime) < toMin(batch.startTime) || toMin(s.endTime) > toMin(batch.endTime)) {
        throw new ApiError(
          400,
          `The period ${s.startTime} to ${s.endTime} is outside the new batch time (${batch.startTime} to ${batch.endTime}). Change the periods first.`
        );
      }
    });
  }
  if (monthlyFee !== undefined) batch.monthlyFee = monthlyFee;
  if (isActive !== undefined) batch.isActive = isActive;

  await batch.save();
  res.json({ success: true, batch });
});

// PUT /api/batches/:id/slots   { slots: [{ subject?, teacher, days?, startTime, endTime }] }
// Replaces the whole timetable
export const saveSlots = asyncHandler(async (req, res) => {
  const batch = await Batch.findOne({ _id: req.params.id, center: req.user.center });
  if (!batch) throw new ApiError(404, "Batch not found");

  const { slots } = req.body;
  if (!Array.isArray(slots)) throw new ApiError(400, "slots must be an array");
  if (slots.length > 20) throw new ApiError(400, "A batch can have at most 20 periods");

  const cleaned = slots.map((s, i) => {
    const n = i + 1;
    if (!s.teacher) throw new ApiError(400, `Period ${n}: choose a teacher`);
    if (!HHMM.test(s.startTime || "") || !HHMM.test(s.endTime || "")) {
      throw new ApiError(400, `Period ${n}: enter a start and an end time`);
    }
    if (toMin(s.endTime) <= toMin(s.startTime)) {
      throw new ApiError(400, `Period ${n}: the end time must be after the start time`);
    }
    return {
      subject: (s.subject || "").trim() || undefined,
      teacher: s.teacher,
      days: Array.isArray(s.days) ? s.days.filter((d) => DAY_KEYS.includes(d)) : [],
      startTime: s.startTime,
      endTime: s.endTime,
    };
  });

  const teacherIds = [...new Set(cleaned.map((s) => String(s.teacher)))];
  const found = await User.find({ _id: { $in: teacherIds }, center: req.user.center, role: "teacher" }).select("_id");
  if (found.length !== teacherIds.length) throw new ApiError(400, "One or more teachers are invalid");

  // Periods must sit inside the batch time
  if (batch.startTime && batch.endTime) {
    cleaned.forEach((s) => {
      if (toMin(s.startTime) < toMin(batch.startTime) || toMin(s.endTime) > toMin(batch.endTime)) {
        throw new ApiError(
          400,
          `The period ${s.startTime} to ${s.endTime} is outside the batch time (${batch.startTime} to ${batch.endTime})`
        );
      }
    });
  }

  // Periods must not overlap on a shared day
  const daysOf = (s) => (s.days.length ? s.days : batch.days.length ? batch.days : DAY_KEYS);
  for (let i = 0; i < cleaned.length; i++) {
    for (let j = i + 1; j < cleaned.length; j++) {
      const a = cleaned[i];
      const b = cleaned[j];
      const shareDay = daysOf(a).some((d) => daysOf(b).includes(d));
      const overlap = toMin(a.startTime) < toMin(b.endTime) && toMin(b.startTime) < toMin(a.endTime);
      if (shareDay && overlap) {
        throw new ApiError(400, `The periods ${a.startTime} to ${a.endTime} and ${b.startTime} to ${b.endTime} overlap`);
      }
    }
  }

  cleaned.sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
  batch.slots = cleaned;
  await batch.save();

  res.json({ success: true });
});

// POST /api/batches/:id/enroll   { studentId, monthlyFee? }
export const enrollStudent = asyncHandler(async (req, res) => {
  const batch = await Batch.findOne({ _id: req.params.id, center: req.user.center });
  if (!batch) throw new ApiError(404, "Batch not found");

  const { studentId, monthlyFee } = req.body;
  if (!studentId) throw new ApiError(400, "studentId is required");

  const student = await Student.findOne({ _id: studentId, center: req.user.center });
  if (!student) throw new ApiError(404, "Student not found");

  let enrollment;
  // The lock stops two requests from giving a new student the same roll number
  await withCenterLock(req.user.center, async () => {
    enrollment = await Enrollment.findOne({ student: student._id, batch: batch._id });

    if (enrollment) {
      if (enrollment.status === "active") throw new ApiError(409, "Student already in this batch");
      // Re-joining after leaving: keep the old roll if nobody took it meanwhile
      const taken =
        enrollment.roll &&
        (await Enrollment.exists({
          batch: batch._id,
          roll: enrollment.roll,
          status: "active",
          _id: { $ne: enrollment._id },
        }));
      if (!enrollment.roll || taken) enrollment.roll = await nextRoll(batch._id);
      enrollment.status = "active";
      enrollment.joinedAt = new Date();
      if (monthlyFee !== undefined) enrollment.monthlyFee = monthlyFee;
      await enrollment.save();
    } else {
      enrollment = await Enrollment.create({
        center: req.user.center,
        student: student._id,
        batch: batch._id,
        roll: await nextRoll(batch._id),
        monthlyFee: monthlyFee !== undefined ? monthlyFee : batch.monthlyFee,
      });
    }
  });

  res.status(201).json({ success: true, enrollment });
});

// GET /api/batches/:id/students
export const batchStudents = asyncHandler(async (req, res) => {
  const batch = await loadBatch(req);

  const activeIds = await activeStudentIds(req.user.center, batch._id);
  const enrollments = await Enrollment.find({ batch: batch._id, status: "active", student: { $in: activeIds } })
    .populate({
      path: "student",
      select: "studentId name phone parents",
      populate: { path: "parents", select: "name phone" },
    })
    .sort({ roll: 1, joinedAt: 1 });

  res.json({ success: true, count: enrollments.length, enrollments: enrollments.filter((e) => e.student) });
});

// PATCH /api/batches/enrollments/:id   { status?, monthlyFee?, roll? }
export const updateEnrollment = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOne({ _id: req.params.id, center: req.user.center });
  if (!enrollment) throw new ApiError(404, "Enrollment not found");

  const { status, monthlyFee, roll } = req.body;

  if (status !== undefined) {
    if (!["active", "left"].includes(status)) throw new ApiError(400, "Invalid status");
    enrollment.status = status;
  }
  if (monthlyFee !== undefined) enrollment.monthlyFee = monthlyFee;

  if (roll !== undefined) {
    const r = Number(roll);
    if (!Number.isInteger(r) || r < 1) throw new ApiError(400, "Roll must be a whole number, 1 or more");
    const clash = await Enrollment.findOne({
      batch: enrollment.batch,
      roll: r,
      status: "active",
      _id: { $ne: enrollment._id },
    });
    if (clash) throw new ApiError(409, `Roll ${r} is already taken in this batch`);
    enrollment.roll = r;
  }

  await enrollment.save();
  res.json({ success: true, enrollment });
});