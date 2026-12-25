import Student from "../models/Student.js";
import User from "../models/User.js";
import Enrollment from "../models/Enrollment.js";
import Exam from "../models/Exam.js";
import Fee from "../models/Fee.js";
import Attendance from "../models/Attendance.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertCanAddStudent, getUsage } from "../utils/planLimits.js";
import { withCenterLock } from "../utils/lock.js";

const round1 = (n) => Math.round(n * 10) / 10;

// Make sure every id is a parent user in the same center
const validateParents = async (ids, center) => {
  if (!ids || ids.length === 0) return [];
  const found = await User.find({ _id: { $in: ids }, center, role: "parent" }).select("_id");
  if (found.length !== new Set(ids.map(String)).size) {
    throw new ApiError(400, "One or more parents are invalid");
  }
  return found.map((p) => p._id);
};

// Next ID = highest existing number + 1 (safe after deletions)
const nextStudentId = async (center) => {
  // Compare the number in the ID, not the text, so STU-10000 comes after STU-9999
  const [last] = await Student.aggregate([
    { $match: { center } },
    {
      $addFields: {
        n: { $convert: { input: { $substrCP: ["$studentId", 4, 20] }, to: "int", onError: 0, onNull: 0 } },
      },
    },
    { $sort: { n: -1 } },
    { $limit: 1 },
  ]);
  return `STU-${String((last?.n || 0) + 1).padStart(4, "0")}`;
};

// POST /api/students
export const createStudent = asyncHandler(async (req, res) => {
  const { name, gender, dob, phone, address, parents } = req.body;
  if (!name) throw new ApiError(400, "name is required");

  const center = req.user.center;
  let student;

  // The lock keeps the plan check and the insert together, so two requests
  // at the same time cannot both pass the check and go over the limit.
  await withCenterLock(center, async () => {
    await assertCanAddStudent(center);
    const parentIds = await validateParents(parents, center);

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        student = await Student.create({
          center,
          studentId: await nextStudentId(center),
          name,
          gender: gender || undefined,
          dob: dob || undefined,
          phone,
          address,
          parents: parentIds,
        });
        break;
      } catch (err) {
        if (err.code !== 11000 || attempt === 2) throw err; // retry only on ID collision
      }
    }
  });

  res.status(201).json({ success: true, student });
});

// GET /api/students?search=&page=&limit=   (page is optional; without it all students are returned)
export const listStudents = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = { center: req.user.center };

  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { studentId: rx }, { phone: rx }];
  }

  const paged = req.query.page !== undefined;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const query = Student.find(filter).populate("parents", "name phone").sort({ createdAt: -1 });
  if (paged) query.skip((page - 1) * limit).limit(limit);

  const [students, total] = await Promise.all([query, Student.countDocuments(filter)]);

  res.json({
    success: true,
    count: students.length,
    total,
    page: paged ? page : 1,
    pages: paged ? Math.max(1, Math.ceil(total / limit)) : 1,
    students,
  });
});

// GET /api/students/my  (parent portal: only their own children)
// GET /api/students/my  (parent portal: only their own children, with their batches)
export const myChildren = asyncHandler(async (req, res) => {
  const students = await Student.find({
    center: req.user.center,
    parents: req.user._id,
    isActive: true,
  });

  const enrollments = await Enrollment.find({
    student: { $in: students.map((s) => s._id) },
    status: "active",
  }).populate("batch", "name startTime endTime");

  const byStudent = {};
  enrollments.forEach((e) => {
    if (e.batch) (byStudent[e.student] ||= []).push(e.batch);
  });

  res.json({
    success: true,
    count: students.length,
    students: students.map((s) => ({ ...s.toObject(), batches: byStudent[s._id] || [] })),
  });
});

// GET /api/students/:id  -> profile + exam stats + class rank + what a delete would remove
export const getStudent = asyncHandler(async (req, res) => {
  const center = req.user.center;
  const student = await Student.findOne({ _id: req.params.id, center }).populate("parents", "name phone");
  if (!student) throw new ApiError(404, "Student not found");

  const sid = String(student._id);

  const enrollments = await Enrollment.find({ student: student._id, status: "active" }).populate(
    "batch",
    "name subject"
  );
  const active = enrollments.filter((e) => e.batch);
  const batchIds = active.map((e) => e.batch._id);

  // Classmates per batch (for ranking)
  const mates = await Enrollment.find({ batch: { $in: batchIds }, status: "active" }).select("batch student");
  const matesByBatch = {};
  mates.forEach((m) => {
    (matesByBatch[m.batch] ||= new Set()).add(String(m.student));
  });

  const exams = await Exam.find({
    center,
    $or: [{ "results.student": student._id }, { batch: { $in: batchIds } }],
  }).select("batch name date totalMarks results");

  const percentOf = (r, total) =>
    r.absent || r.marks === null || r.marks === undefined ? null : (r.marks / total) * 100;

  // This student's own graded results
  const mine = [];
  exams.forEach((e) => {
    const r = e.results.find((x) => String(x.student) === sid);
    const p = r ? percentOf(r, e.totalMarks) : null;
    if (p !== null) mine.push({ exam: e, marks: r.marks, percent: p });
  });
  const best = mine.reduce((b, m) => (!b || m.percent > b.percent ? m : b), null);

  // Rank inside each batch the student is currently in, by average percent
  const ranks = active.map((en) => {
    const bid = String(en.batch._id);
    const classmates = matesByBatch[bid] || new Set();
    const acc = {};
    exams
      .filter((e) => String(e.batch) === bid)
      .forEach((e) => {
        e.results.forEach((r) => {
          const s = String(r.student);
          if (!classmates.has(s)) return;
          const p = percentOf(r, e.totalMarks);
          if (p === null) return;
          acc[s] = acc[s] || { sum: 0, n: 0 };
          acc[s].sum += p;
          acc[s].n += 1;
        });
      });

    const avgs = Object.values(acc).map((v) => v.sum / v.n);
    const mineAvg = acc[sid] ? acc[sid].sum / acc[sid].n : null;

    return {
      batchId: bid,
      batchName: en.batch.name,
      averagePercent: mineAvg === null ? null : round1(mineAvg),
      rank: mineAvg === null ? null : avgs.filter((a) => a > mineAvg).length + 1,
      outOf: avgs.length,
    };
  });

  // Counts shown in the delete warning
  const [allEnrollments, feeDocs, attendanceDays, examResults] = await Promise.all([
    Enrollment.countDocuments({ student: student._id }),
    Fee.find({ center, student: student._id }).select("paid"),
    Attendance.countDocuments({ center, "records.student": student._id }),
    Exam.countDocuments({ center, "results.student": student._id }),
  ]);

  res.json({
    success: true,
    student,
    enrollments: active.map((e) => ({
      _id: e._id,
      batch: e.batch,
      monthlyFee: e.monthlyFee,
      joinedAt: e.joinedAt,
    })),
    stats: {
      examsTaken: mine.length,
      averagePercent: mine.length ? round1(mine.reduce((s, m) => s + m.percent, 0) / mine.length) : null,
      highest: best
        ? {
            percent: round1(best.percent),
            marks: best.marks,
            totalMarks: best.exam.totalMarks,
            examName: best.exam.name,
            date: best.exam.date,
          }
        : null,
      ranks,
    },
    related: {
      enrollments: allEnrollments,
      feeRecords: feeDocs.length,
      paidTotal: feeDocs.reduce((s, f) => s + f.paid, 0),
      attendanceDays,
      examResults,
    },
  });
});

// PATCH /api/students/:id   (send "parents": [...] to replace the linked parents)
export const updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, center: req.user.center });
  if (!student) throw new ApiError(404, "Student not found");

  const { name, gender, dob, phone, address, isActive, parents } = req.body;
  const activating = isActive === true && !student.isActive;

  const save = async () => {
    if (activating) await assertCanAddStudent(req.user.center);

    if (name !== undefined) {
      if (!String(name).trim()) throw new ApiError(400, "name cannot be empty");
      student.name = name;
    }
    if (gender !== undefined) student.gender = gender || undefined;
    if (dob !== undefined) student.dob = dob || undefined;
    if (phone !== undefined) student.phone = phone;
    if (address !== undefined) student.address = address;
    if (isActive !== undefined) student.isActive = isActive;
    if (parents !== undefined) student.parents = await validateParents(parents, req.user.center);

    await student.save();
    await student.populate("parents", "name phone");
  };

  // Reactivating a student uses a seat, so it needs the same lock as create
  if (activating) await withCenterLock(req.user.center, save);
  else await save();

  res.json({ success: true, student });
});

// DELETE /api/students/:id  -> permanent; also removes the student's enrollments, fees, attendance and marks
export const deleteStudent = asyncHandler(async (req, res) => {
  const center = req.user.center;
  const student = await Student.findOne({ _id: req.params.id, center });
  if (!student) throw new ApiError(404, "Student not found");

  const id = student._id;
  // Not a transaction (Mongo runs as a single server), so the order matters:
  // the student document is deleted last. If a step fails, the student still
  // exists and another delete finishes the cleanup.
  const attBatches = await Attendance.find({ center, "records.student": id }).distinct("batch");
  await Promise.all([
    Enrollment.deleteMany({ student: id }),
    Fee.deleteMany({ student: id }),
    Attendance.updateMany({ center, "records.student": id }, { $pull: { records: { student: id } } }),
    Exam.updateMany({ center, "results.student": id }, { $pull: { results: { student: id } } }),
  ]);
  await student.deleteOne();
  // Remove attendance days that were left with no records (only the student's batches)
  if (attBatches.length) {
    await Attendance.deleteMany({ batch: { $in: attBatches }, records: { $size: 0 } });
  }

  res.json({ success: true });
});

// GET /api/students/usage
export const studentUsage = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await getUsage(req.user.center)) });
});