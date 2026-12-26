import Message from "../models/Message.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertMessagesAllowed, getCenterPlan } from "../utils/planLimits.js";

const MAX_BODY = 2000;

const cleanBody = (body) => {
  const text = String(body ?? "").trim();
  if (!text) throw new ApiError(400, "Message text is required");
  if (text.length > MAX_BODY) throw new ApiError(400, `Message must be ${MAX_BODY} characters or less`);
  return text;
};

// GET /api/messages/unread -> number for the notification badge
export const unreadCount = asyncHandler(async (req, res) => {
  const plan = await getCenterPlan(req.user.center);
  if (!plan.messages) return res.json({ success: true, count: 0 });

  const filter =
    req.user.role === "parent"
      ? { center: req.user.center, parent: req.user._id, senderRole: "admin", readByParent: false }
      : { center: req.user.center, senderRole: "parent", readByAdmin: false };

  const count = await Message.countDocuments(filter);
  res.json({ success: true, count });
});

// GET /api/messages/threads  (admin) -> every parent with the last message and unread count
export const listThreads = asyncHandler(async (req, res) => {
  await assertMessagesAllowed(req.user.center);
  const center = req.user.center;

  const parents = await User.find({ center, role: "parent", isActive: true })
    .select("name phone")
    .sort({ name: 1 });

  const students = await Student.find({
    center,
    isActive: true,
    parents: { $in: parents.map((p) => p._id) },
  }).select("name parents");

  const kidsByParent = {};
  students.forEach((s) => {
    s.parents.forEach((p) => {
      (kidsByParent[String(p)] ||= []).push(s.name);
    });
  });

  const last = await Message.aggregate([
    { $match: { center } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$parent",
        body: { $first: "$body" },
        senderRole: { $first: "$senderRole" },
        createdAt: { $first: "$createdAt" },
        unread: {
          $sum: {
            $cond: [{ $and: [{ $eq: ["$senderRole", "parent"] }, { $ne: ["$readByAdmin", true] }] }, 1, 0],
          },
        },
      },
    },
  ]);

  const byParent = Object.fromEntries(last.map((x) => [String(x._id), x]));

  res.json({
    success: true,
    threads: parents.map((p) => ({
      parent: { _id: p._id, name: p.name, phone: p.phone },
      children: kidsByParent[String(p._id)] || [],
      last: byParent[String(p._id)] || null,
    })),
  });
});

// GET /api/messages/thread/:parentId   (admin: any parent, parent: "me" or own id)
// Opening a thread marks the other side's messages as read.
export const getThread = asyncHandler(async (req, res) => {
  await assertMessagesAllowed(req.user.center);
  const center = req.user.center;
  let parentId;

  if (req.user.role === "parent") {
    if (req.params.parentId !== "me" && String(req.params.parentId) !== String(req.user._id)) {
      throw new ApiError(403, "This is not your conversation");
    }
    parentId = req.user._id;
  } else {
    if (!/^[a-f\d]{24}$/i.test(req.params.parentId)) throw new ApiError(400, "Invalid parent");
    const parent = await User.findOne({ _id: req.params.parentId, center, role: "parent" }).select("name phone");
    if (!parent) throw new ApiError(404, "Parent not found");
    parentId = parent._id;
  }

  if (req.user.role === "parent") {
    await Message.updateMany(
      { center, parent: parentId, senderRole: "admin", readByParent: false },
      { $set: { readByParent: true } }
    );
  } else {
    await Message.updateMany(
      { center, parent: parentId, senderRole: "parent", readByAdmin: false },
      { $set: { readByAdmin: true } }
    );
  }

  const messages = await Message.find({ center, parent: parentId }).sort({ createdAt: 1 }).limit(500);

  res.json({ success: true, count: messages.length, messages });
});

// POST /api/messages
// admin: { parentId, body }. parent: { body } (goes to their own thread).
export const sendMessage = asyncHandler(async (req, res) => {
  await assertMessagesAllowed(req.user.center);
  const center = req.user.center;
  const body = cleanBody(req.body.body);

  let parent;
  if (req.user.role === "parent") {
    parent = req.user._id;
  } else {
    const { parentId } = req.body;
    if (!parentId || !/^[a-f\d]{24}$/i.test(String(parentId))) throw new ApiError(400, "parentId is required");
    const found = await User.findOne({ _id: parentId, center, role: "parent", isActive: true }).select("_id");
    if (!found) throw new ApiError(404, "Parent not found");
    parent = found._id;
  }

  const message = await Message.create({
    center,
    parent,
    sender: req.user._id,
    senderRole: req.user.role === "parent" ? "parent" : "admin",
    body,
    readByParent: req.user.role === "parent",
    readByAdmin: req.user.role !== "parent",
  });

  res.status(201).json({ success: true, message });
});
