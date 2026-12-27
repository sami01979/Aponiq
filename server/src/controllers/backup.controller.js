import Center from "../models/Center.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import Batch from "../models/Batch.js";
import Enrollment from "../models/Enrollment.js";
import Fee from "../models/Fee.js";
import PaymentRequest from "../models/PaymentRequest.js";
import Attendance from "../models/Attendance.js";
import Exam from "../models/Exam.js";
import Announcement from "../models/Announcement.js";
import Message from "../models/Message.js";
import TeacherAttendance from "../models/TeacherAttendance.js";
import Expense from "../models/Expense.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const VERSION = 1;

// Every collection that is copied in a backup, in restore order (parents before children)
const PARTS = [
  ["students", Student],
  ["batches", Batch],
  ["enrollments", Enrollment],
  ["fees", Fee],
  ["paymentRequests", PaymentRequest],
  ["attendance", Attendance],
  ["exams", Exam],
  ["announcements", Announcement],
  ["teacherAttendance", TeacherAttendance],
  ["expenses", Expense],
  ["messages", Message],
];

const MAX_DOCS = 300000;

// GET /api/backup  (admin) -> one JSON file with all data of the center.
// Logins (users and passwords) are listed for reference but are never restored.
export const exportBackup = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center).select("name phone address plan status");
  if (!center) throw new ApiError(404, "Center not found");

  const data = {};
  for (const [key, Model] of PARTS) {
    data[key] = await Model.find({ center: req.user.center }).lean();
  }
  data.users = await User.find({ center: req.user.center }).select("name phone email role isActive").lean();

  res.json({
    app: "Pathoniq",
    version: VERSION,
    exportedAt: new Date().toISOString(),
    centerId: String(req.user.center),
    center,
    data,
  });
});

// POST /api/backup/restore  { backup file content }  (admin)
// Replaces students, batches, fees, attendance, exams, notices, messages and expenses
// of the center with the backup. Users, passwords and center settings stay the same.
export const restoreBackup = asyncHandler(async (req, res) => {
  const backup = req.body;
  // Old backup files carry the old app name "Aponiq". Accept both names.
  if (
    !backup ||
    !["Pathoniq", "Aponiq"].includes(backup.app) ||
    backup.version !== VERSION ||
    typeof backup.data !== "object"
  ) {
    throw new ApiError(400, "This is not an Pathoniq backup file");
  }
  if (String(backup.centerId) !== String(req.user.center)) {
    throw new ApiError(400, "This backup belongs to another center. Only a backup of your own center can be restored.");
  }

  const center = req.user.center;
  const data = backup.data;
  const total = PARTS.reduce((n, [key]) => n + (Array.isArray(data[key]) ? data[key].length : 0), 0);
  if (total > MAX_DOCS) throw new ApiError(400, "This backup file is too large");

  for (const [key] of PARTS) {
    if (data[key] !== undefined && !Array.isArray(data[key])) {
      throw new ApiError(400, `The backup file is damaged (${key})`);
    }
  }

  // Keep references that point to logins of this center only
  const userIds = new Set((await User.find({ center }).select("_id").lean()).map((u) => String(u._id)));
  const rows = (key) => (data[key] || []).map((doc) => ({ ...doc, center }));

  const students = rows("students").map((s) => ({
    ...s,
    parents: (s.parents || []).filter((id) => userIds.has(String(id))),
  }));
  const messages = rows("messages").filter((m) => userIds.has(String(m.parent)) && userIds.has(String(m.sender)));
  // Parents of this center only; reviewedBy is kept only when that login still exists
  const paymentRequests = rows("paymentRequests")
    .filter((r) => userIds.has(String(r.parent)))
    .map((r) => {
      const out = { ...r };
      if (out.reviewedBy && !userIds.has(String(out.reviewedBy))) delete out.reviewedBy;
      return out;
    });

  // Checks before anything is deleted, so a bad file never wipes current data
  const batchIds = new Set(rows("batches").map((b) => String(b._id)));
  const studentIds = new Set(students.map((s) => String(s._id)));
  const enrollIds = new Set(rows("enrollments").map((e) => String(e._id)));
  const feeIds = new Set(rows("fees").map((f) => String(f._id)));
  const badRefs =
    rows("enrollments").some((e) => !batchIds.has(String(e.batch)) || !studentIds.has(String(e.student))) ||
    rows("fees").some(
      (f) => !studentIds.has(String(f.student)) || !batchIds.has(String(f.batch)) || !enrollIds.has(String(f.enrollment))
    ) ||
    paymentRequests.some((r) => !feeIds.has(String(r.fee)) || !studentIds.has(String(r.student))) ||
    rows("attendance").some((a) => !batchIds.has(String(a.batch))) ||
    rows("exams").some((e) => !batchIds.has(String(e.batch)));
  if (badRefs) throw new ApiError(400, "The backup file is damaged. Some records point to missing students or batches.");

  // Remove current records (keep logins, center settings and unread state clean), then insert backup
  for (const [key, Model] of [...PARTS].reverse()) {
    await Model.deleteMany({ center });
  }

  const toInsert = {
    students,
    batches: rows("batches"),
    enrollments: rows("enrollments"),
    fees: rows("fees"),
    paymentRequests,
    attendance: rows("attendance"),
    exams: rows("exams"),
    announcements: rows("announcements"),
    teacherAttendance: rows("teacherAttendance"),
    expenses: rows("expenses"),
    messages,
  };

  const restored = {};
  try {
    for (const [key, Model] of PARTS) {
      const docs = toInsert[key];
      if (docs.length) await Model.insertMany(docs, { ordered: false });
      restored[key] = docs.length;
    }
  } catch {
    // Old data is already removed. Give the admin a clear message so they can try again with a fresh file.
    throw new ApiError(400, "Restore stopped: the backup file has records that could not be saved. Restore a newer backup file.");
  }

  res.json({ success: true, restored });
});
