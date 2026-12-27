import Center from "../models/Center.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import { PLANS, PLAN_KEYS } from "../config/plans.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// GET /api/superadmin/overview
export const overview = asyncHandler(async (req, res) => {
  const now = new Date();
  const week = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const centers = await Center.find().select("status subscriptionEndsAt createdAt plan requestedPlan");
  const stats = {
    total: centers.length,
    pending: 0,
    planRequests: 0,
    active: 0,
    suspended: 0,
    expiringSoon: 0,
    expired: 0,
    paid: 0,
    unpaid: 0,
    unpaidAmount: 0,
    newLast30Days: 0,
  };
  centers.forEach((c) => {
    stats[c.status] += 1;
    // Active or suspended centers that asked for a plan change
    if (c.status !== "pending" && c.requestedPlan) stats.planRequests += 1;
    if (c.createdAt && c.createdAt >= monthAgo) stats.newLast30Days += 1;
    // Paid means the paid-until date is today or later
    const paid = Boolean(c.subscriptionEndsAt && c.subscriptionEndsAt >= now);
    if (paid) stats.paid += 1;
    else {
      stats.unpaid += 1;
      stats.unpaidAmount += PLANS[c.plan]?.price || PLANS.basic.price;
    }
    if (c.status === "active" && c.subscriptionEndsAt) {
      if (c.subscriptionEndsAt < now) stats.expired += 1;
      else if (c.subscriptionEndsAt <= week) stats.expiringSoon += 1;
    }
  });

  const students = await Student.countDocuments({ isActive: true });

  res.json({ success: true, stats: { ...stats, students } });
});

// GET /api/superadmin/centers?status=pending
export const listCenters = asyncHandler(async (req, res) => {
  const now = new Date();
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  // payment=paid: paid-until date is today or later. payment=unpaid: no date yet or the date has passed.
  if (req.query.payment === "paid") filter.subscriptionEndsAt = { $gte: now };
  if (req.query.payment === "unpaid") {
    filter.$or = [{ subscriptionEndsAt: { $exists: false } }, { subscriptionEndsAt: null }, { subscriptionEndsAt: { $lt: now } }];
  }
  // planRequest=1: active or suspended centers that asked for a plan change
  if (req.query.planRequest === "1") {
    filter.requestedPlan = { $ne: null };
    filter.status = { $ne: "pending" };
  }

  const centers = await Center.find(filter).sort({ createdAt: -1 });
  const ids = centers.map((c) => c._id);

  const admins = await User.find({ role: "admin", center: { $in: ids } }).select("name phone center");
  const adminByCenter = {};
  admins.forEach((a) => {
    if (!adminByCenter[a.center]) adminByCenter[a.center] = a;
  });

  const counts = await Student.aggregate([
    { $match: { center: { $in: ids }, isActive: true } },
    { $group: { _id: "$center", n: { $sum: 1 } } },
  ]);
  const countByCenter = {};
  counts.forEach((c) => (countByCenter[c._id] = c.n));

  res.json({
    success: true,
    count: centers.length,
    centers: centers.map((c) => {
      const plan = PLANS[c.plan] ? c.plan : "basic";
      const paid = Boolean(c.subscriptionEndsAt && c.subscriptionEndsAt >= now);
      const wanted = c.requestedPlan && PLANS[c.requestedPlan] ? c.requestedPlan : null;
      return {
        ...c.toObject(),
        plan,
        planLabel: PLANS[plan].label,
        amount: PLANS[plan].price,
        requestedPlan: wanted,
        requestedPlanLabel: wanted ? PLANS[wanted].label : null,
        requestedAmount: wanted ? PLANS[wanted].price : null,
        paymentStatus: paid ? "paid" : "unpaid",
        admin: adminByCenter[c._id] || null,
        studentCount: countByCenter[c._id] || 0,
        studentLimit: PLANS[plan].maxStudents,
      };
    }),
  });
});

// PATCH /api/superadmin/centers/:id   { status?, plan?, subscriptionEndsAt?, notes? }
export const updateCenter = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.params.id);
  if (!center) throw new ApiError(404, "Center not found");

  const { status, plan, requestedPlan, subscriptionEndsAt, notes } = req.body;

  if (status !== undefined) {
    if (!["pending", "active", "suspended"].includes(status)) throw new ApiError(400, "Invalid status");
    center.status = status;
  }
  if (plan !== undefined) {
    if (!PLAN_KEYS.includes(plan)) throw new ApiError(400, `plan must be one of: ${PLAN_KEYS.join(", ")}`);
    center.plan = plan;
    // A plan change settles any open request from the center admin
    center.requestedPlan = null;
  }
  // requestedPlan: null declines the center admin's plan change request
  if (requestedPlan !== undefined && plan === undefined) {
    if (requestedPlan !== null) throw new ApiError(400, "requestedPlan can only be set to null");
    center.requestedPlan = null;
  }
  if (subscriptionEndsAt !== undefined) {
    if (subscriptionEndsAt === null) {
      center.subscriptionEndsAt = undefined;
    } else {
      const d = new Date(subscriptionEndsAt);
      if (isNaN(d)) throw new ApiError(400, "Invalid subscriptionEndsAt");
      center.subscriptionEndsAt = d;
    }
  }
  if (notes !== undefined) center.notes = notes;

  await center.save();
  res.json({ success: true, center });
});

// Filter for active centers whose plan fee is not paid (no paid-until date, or the date has passed)
const unpaidActiveFilter = (now) => ({
  status: "active",
  $or: [{ subscriptionEndsAt: { $exists: false } }, { subscriptionEndsAt: null }, { subscriptionEndsAt: { $lte: now } }],
});

// POST /api/superadmin/centers/:id/remind
// Sends a payment reminder to one active center that has not paid its plan fee yet.
export const remindCenter = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.params.id);
  if (!center) throw new ApiError(404, "Center not found");
  const now = new Date();
  const paid = Boolean(center.subscriptionEndsAt && center.subscriptionEndsAt > now);
  if (center.status !== "active" || paid) {
    throw new ApiError(400, "Only an active center with an unpaid plan fee can get a reminder.");
  }
  center.paymentReminderAt = now;
  await center.save();
  res.json({ success: true, center });
});

// POST /api/superadmin/remind-unpaid
// Sends a payment reminder to every active center that has not paid its plan fee yet.
export const remindUnpaid = asyncHandler(async (req, res) => {
  const now = new Date();
  const result = await Center.updateMany(unpaidActiveFilter(now), { $set: { paymentReminderAt: now } });
  res.json({ success: true, count: result.modifiedCount });
});