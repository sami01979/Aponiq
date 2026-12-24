import TeacherAttendance from "../models/TeacherAttendance.js";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ["present", "absent", "late"];

const activeTeachers = (center) =>
  User.find({ center, role: "teacher", isActive: true })
    .select("name phone")
    .sort({ name: 1 });

// GET /api/teacher-attendance?date=2026-10-10
// Returns the active teachers of the center plus any saved attendance for that date
export const getTeacherAttendance = asyncHandler(async (req, res) => {
  const { date } = req.query;
  if (!date) throw new ApiError(400, "date is required");
  if (!DATE_RX.test(date)) throw new ApiError(400, "date must be YYYY-MM-DD");

  const [teachers, attendance] = await Promise.all([
    activeTeachers(req.user.center),
    TeacherAttendance.findOne({ center: req.user.center, date }),
  ]);

  res.json({
    success: true,
    date,
    teachers: teachers.map((t) => ({ _id: t._id, name: t.name, phone: t.phone })),
    attendance: attendance || null,
  });
});

// POST /api/teacher-attendance
// { date: "2026-10-10", records: [{ teacherId, status }] }
export const markTeacherAttendance = asyncHandler(async (req, res) => {
  const { date, records } = req.body;

  if (!date || !Array.isArray(records)) {
    throw new ApiError(400, "date and records are required");
  }
  if (!DATE_RX.test(date)) throw new ApiError(400, "date must be YYYY-MM-DD");

  const teachers = await activeTeachers(req.user.center);
  const allowed = new Set(teachers.map((t) => String(t._id)));

  const seen = new Set();
  for (const r of records) {
    if (!r.teacherId || !STATUSES.includes(r.status)) {
      throw new ApiError(400, `Each record needs teacherId and status (${STATUSES.join("/")})`);
    }
    if (!allowed.has(String(r.teacherId))) {
      throw new ApiError(400, `Teacher ${r.teacherId} is not an active teacher in this center`);
    }
    if (seen.has(String(r.teacherId))) throw new ApiError(400, "Duplicate teacher in records");
    seen.add(String(r.teacherId));
  }

  const attendance = await TeacherAttendance.findOneAndUpdate(
    { center: req.user.center, date },
    {
      center: req.user.center,
      date,
      records: records.map((r) => ({ teacher: r.teacherId, status: r.status })),
      markedBy: req.user._id,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(201).json({ success: true, attendance });
});
