import Announcement from "../models/Announcement.js";
import Batch from "../models/Batch.js";
import Student from "../models/Student.js";
import Enrollment from "../models/Enrollment.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const AUDIENCES = ["all", "parents", "teachers"];

// POST /api/announcements   { title, body, audience, batch? }
export const createAnnouncement = asyncHandler(async (req, res) => {
  const { title, body, audience = "all", batch } = req.body;

  if (!title || !body) throw new ApiError(400, "title and body are required");
  if (!AUDIENCES.includes(audience)) throw new ApiError(400, `audience must be one of: ${AUDIENCES.join(", ")}`);

  let batchId = null;
  if (batch) {
    if (audience !== "parents") throw new ApiError(400, "A batch can only be targeted when audience is parents");
    const b = await Batch.findOne({ _id: batch, center: req.user.center });
    if (!b) throw new ApiError(404, "Batch not found");
    batchId = b._id;
  }

  const announcement = await Announcement.create({
    center: req.user.center,
    title,
    body,
    audience,
    batch: batchId,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, announcement });
});

// GET /api/announcements
// admin: everything. teacher: all + teachers. parent: all + parents (their batches only).
export const listAnnouncements = asyncHandler(async (req, res) => {
  const filter = { center: req.user.center };

  if (req.user.role === "teacher") {
    filter.audience = { $in: ["all", "teachers"] };
  }

  if (req.user.role === "parent") {
    const kids = await Student.find({ center: req.user.center, parents: req.user._id, isActive: true }).select("_id");
    const batchIds = await Enrollment.distinct("batch", {
      student: { $in: kids.map((k) => k._id) },
      status: "active",
    });
    filter.audience = { $in: ["all", "parents"] };
    filter.$or = [{ batch: null }, { batch: { $in: batchIds } }];
  }

  const announcements = await Announcement.find(filter)
    .populate("batch", "name")
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({ success: true, count: announcements.length, announcements });
});

// DELETE /api/announcements/:id
export const deleteAnnouncement = asyncHandler(async (req, res) => {
  const deleted = await Announcement.findOneAndDelete({ _id: req.params.id, center: req.user.center });
  if (!deleted) throw new ApiError(404, "Announcement not found");
  res.json({ success: true });
});