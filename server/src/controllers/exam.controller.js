import Exam from "../models/Exam.js";
import Batch from "../models/Batch.js";
import Enrollment from "../models/Enrollment.js";
import Student from "../models/Student.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { activeStudentIds } from "../utils/roster.js";

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

// Batch in the user's center; teachers only get their own
const loadBatch = async (req, batchId) => {
  const batch = await Batch.findOne({ _id: batchId, center: req.user.center });
  if (!batch) throw new ApiError(404, "Batch not found");
  if (req.user.role === "teacher" && !batch.hasTeacher(req.user._id)) {
    throw new ApiError(403, "This is not your batch");
  }
  return batch;
};

const loadExam = async (req) => {
  const exam = await Exam.findOne({ _id: req.params.id, center: req.user.center });
  if (!exam) throw new ApiError(404, "Exam not found");
  await loadBatch(req, exam.batch); // enforces teacher ownership
  return exam;
};

const graded = (exam) => exam.results.filter((r) => !r.absent && r.marks !== null && r.marks !== undefined);
const avg = (list) => (list.length ? Math.round((list.reduce((s, r) => s + r.marks, 0) / list.length) * 10) / 10 : null);

// POST /api/exams   { batchId, name, date, totalMarks, passMarks? }
export const createExam = asyncHandler(async (req, res) => {
  const { batchId, name, date, totalMarks, passMarks } = req.body;

  if (!batchId || !name || !date || totalMarks === undefined) {
    throw new ApiError(400, "batchId, name, date and totalMarks are required");
  }
  if (!DATE_RX.test(date)) throw new ApiError(400, "date must be YYYY-MM-DD");

  const total = Number(totalMarks);
  if (!Number.isFinite(total) || total <= 0) throw new ApiError(400, "totalMarks must be a positive number");

  let pass;
  if (passMarks !== undefined && passMarks !== null && passMarks !== "") {
    pass = Number(passMarks);
    if (!Number.isFinite(pass) || pass < 0 || pass > total) throw new ApiError(400, "passMarks must be between 0 and totalMarks");
  }

  const batch = await loadBatch(req, batchId);

  const exam = await Exam.create({
    center: req.user.center,
    batch: batch._id,
    name,
    date,
    totalMarks: total,
    passMarks: pass,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, exam });
});

// GET /api/exams?batchId=
export const listExams = asyncHandler(async (req, res) => {
  const { batchId } = req.query;
  const filter = { center: req.user.center };

  if (req.user.role === "teacher") {
    const own = await Batch.find({ center: req.user.center, ...Batch.teacherFilter(req.user._id) }).select("_id");
    const ownIds = own.map((b) => String(b._id));
    if (batchId && !ownIds.includes(String(batchId))) throw new ApiError(403, "This is not your batch");
    filter.batch = batchId || { $in: ownIds };
  } else if (batchId) {
    filter.batch = batchId;
  }

  const exams = await Exam.find(filter).populate("batch", "name").sort({ date: -1, createdAt: -1 });

  res.json({
    success: true,
    count: exams.length,
    exams: exams.map((e) => ({
      _id: e._id,
      name: e.name,
      date: e.date,
      batch: e.batch,
      totalMarks: e.totalMarks,
      passMarks: e.passMarks,
      gradedCount: graded(e).length,
      average: avg(graded(e)),
    })),
  });
});

// GET /api/exams/:id  -> exam + roster with current marks
export const getExam = asyncHandler(async (req, res) => {
  const exam = await loadExam(req);
  await exam.populate("batch", "name");

  const activeIds = await activeStudentIds(req.user.center, exam.batch._id);
  const enrollments = await Enrollment.find({ batch: exam.batch._id, status: "active", student: { $in: activeIds } })
    .populate("student", "studentId name")
    .sort({ joinedAt: 1 });

  const byStudent = {};
  exam.results.forEach((r) => (byStudent[r.student] = r));

  res.json({
    success: true,
    exam: {
      _id: exam._id,
      name: exam.name,
      date: exam.date,
      batch: exam.batch,
      totalMarks: exam.totalMarks,
      passMarks: exam.passMarks,
    },
    roster: enrollments.map((e) => ({
      _id: e.student._id,
      studentId: e.student.studentId,
      name: e.student.name,
      marks: byStudent[e.student._id]?.marks ?? null,
      absent: byStudent[e.student._id]?.absent ?? false,
    })),
  });
});

// PUT /api/exams/:id/results   { results: [{ studentId, marks, absent }] }
export const saveResults = asyncHandler(async (req, res) => {
  const { results } = req.body;
  if (!Array.isArray(results)) throw new ApiError(400, "results must be an array");

  const exam = await loadExam(req);

  const allowed = new Set((await activeStudentIds(req.user.center, exam.batch)).map(String));


  const seen = new Set();
  const cleaned = [];

  for (const r of results) {
    if (!r.studentId) throw new ApiError(400, "Each result needs studentId");
    if (!allowed.has(String(r.studentId))) throw new ApiError(400, `Student ${r.studentId} is not enrolled in this batch`);
    if (seen.has(String(r.studentId))) throw new ApiError(400, "Duplicate student in results");
    seen.add(String(r.studentId));

    if (r.absent) {
      cleaned.push({ student: r.studentId, marks: null, absent: true });
      continue;
    }
    if (r.marks === null || r.marks === undefined || r.marks === "") continue; // not graded yet

    const m = Number(r.marks);
    if (!Number.isFinite(m) || m < 0 || m > exam.totalMarks) {
      throw new ApiError(400, `Marks must be between 0 and ${exam.totalMarks}`);
    }
    cleaned.push({ student: r.studentId, marks: m, absent: false });
  }

  exam.results = cleaned;
  await exam.save();

  res.json({ success: true, gradedCount: graded(exam).length, average: avg(graded(exam)) });
});

// DELETE /api/exams/:id
export const deleteExam = asyncHandler(async (req, res) => {
  const exam = await loadExam(req);
  await exam.deleteOne();
  res.json({ success: true });
});

// GET /api/exams/student/:studentId
// Admin: any student in the center. Parent: only their own children.
export const studentResults = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.studentId, center: req.user.center });
  if (!student) throw new ApiError(404, "Student not found");

  if (req.user.role === "parent" && !student.parents.some((p) => String(p) === String(req.user._id))) {
    throw new ApiError(403, "This is not your child");
  }

  const exams = await Exam.find({ center: req.user.center, "results.student": student._id })
    .populate("batch", "name")
    .sort({ date: -1 });

  const entries = exams.map((e) => {
    const mine = e.results.find((r) => String(r.student) === String(student._id));
    const done = graded(e);
    const hasMarks = !mine.absent && mine.marks !== null && mine.marks !== undefined;

    return {
      examId: e._id,
      name: e.name,
      date: e.date,
      batch: e.batch,
      totalMarks: e.totalMarks,
      passMarks: e.passMarks ?? null,
      absent: mine.absent,
      marks: hasMarks ? mine.marks : null,
      percent: hasMarks ? Math.round((mine.marks / e.totalMarks) * 1000) / 10 : null,
      passed: hasMarks && e.passMarks !== undefined && e.passMarks !== null ? mine.marks >= e.passMarks : null,
      classAverage: avg(done),
      rank: hasMarks ? done.filter((r) => r.marks > mine.marks).length + 1 : null,
      outOf: done.length,
    };
  });

  res.json({ success: true, count: entries.length, entries });
});