import { Types } from "mongoose";
import CenterPayment from "../models/CenterPayment.js";
import Center from "../models/Center.js";
import PlatformSetting from "../models/PlatformSetting.js";
import { PLANS } from "../config/plans.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { PAYMENT_METHODS, normalizeTrx, payToOf, centerRequestView } from "../utils/payment.js";

const PHONE_RX = /^01\d{9}$/;
const TRX_RX = /^[A-Z0-9]{6,30}$/;
const METHOD_NAME = { bkash: "bKash", nagad: "Nagad" };
const PAY_TYPES = ["personal", "merchant"];
const DAY = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = 30; // one approved payment adds one month (30 days)

const validId = (id) => Types.ObjectId.isValid(String(id));

// The single platform settings document, created on first use
const getPlatform = () =>
  PlatformSetting.findOneAndUpdate(
    { key: "platform" },
    { $setOnInsert: { key: "platform" } },
    { new: true, upsert: true }
  );

// GET /api/center-payments  (center admin)
// Plan price, Pathoniq payment numbers and the center's own payment history.
export const paymentInfo = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center).select("plan status subscriptionEndsAt paymentReminderAt");
  if (!center) throw new ApiError(404, "Center not found");
  const platform = await getPlatform();

  const plan = PLANS[center.plan] ? center.plan : "basic";
  const requests = await CenterPayment.find({ center: req.user.center })
    .sort({ createdAt: -1 })
    .limit(50)
    .select("-holdsTrx -__v");

  res.json({
    success: true,
    plan,
    planLabel: PLANS[plan].label,
    amount: PLANS[plan].price,
    subscriptionEndsAt: center.subscriptionEndsAt || null,
    // Last payment reminder from the platform owner (shown while the fee is unpaid)
    paymentReminderAt: center.paymentReminderAt || null,
    payTo: payToOf(platform),
    requests: requests.map(centerRequestView),
  });
});

// POST /api/center-payments  { method, senderNumber, trxId }  (center admin)
// The center admin says "we sent this month's plan fee". The paid-until date is not changed until the super admin approves.
export const createCenterPayment = asyncHandler(async (req, res) => {
  const { method } = req.body;
  if (!PAYMENT_METHODS.includes(method)) throw new ApiError(400, "method must be bkash or nagad");

  const senderNumber = String(req.body.senderNumber ?? "").trim();
  if (!PHONE_RX.test(senderNumber)) throw new ApiError(400, "Enter the 11-digit number you paid from, for example 01712345678");
  const trxId = normalizeTrx(req.body.trxId);
  if (!TRX_RX.test(trxId)) throw new ApiError(400, "Enter the TrxID from your bKash/Nagad message (6 to 30 letters and numbers)");

  const center = await Center.findById(req.user.center).select("plan");
  if (!center) throw new ApiError(404, "Center not found");
  const plan = PLANS[center.plan] ? center.plan : "basic";

  const platform = await getPlatform();
  const to = payToOf(platform)[method];
  if (!to) {
    throw new ApiError(400, `Pathoniq has not added a ${METHOD_NAME[method]} number yet. Please contact support.`);
  }

  if (await CenterPayment.exists({ method, trxId, holdsTrx: true })) {
    throw new ApiError(409, "This TrxID is already sent for checking.");
  }
  if (await CenterPayment.exists({ center: center._id, status: "pending" })) {
    throw new ApiError(409, "Your center already has a payment waiting for Pathoniq to check.");
  }
  const wasDeclined = Boolean(await CenterPayment.exists({ method, trxId, status: "declined" }));

  try {
    const request = await CenterPayment.create({
      center: center._id,
      requestedBy: req.user._id,
      plan,
      amount: PLANS[plan].price,
      method,
      receiverNumber: to.number,
      receiverType: to.type,
      senderNumber,
      trxId,
      wasDeclined,
    });
    res.status(201).json({ success: true, request: centerRequestView(request) });
  } catch (err) {
    // Another request with the same center or TrxID was saved at the same moment
    if (err?.code === 11000) throw new ApiError(409, "This payment was just sent. Check your pending payment.");
    throw err;
  }
});

// DELETE /api/center-payments/:id  (center admin cancels their own pending payment)
export const cancelCenterPayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new ApiError(400, "Invalid payment request");

  const request = await CenterPayment.findOneAndUpdate(
    { _id: id, center: req.user.center, status: "pending" },
    { $set: { status: "cancelled", holdsTrx: false } },
    { new: true }
  );
  if (!request) {
    const existing = await CenterPayment.findOne({ _id: id, center: req.user.center }).select("status");
    if (!existing) throw new ApiError(404, "Payment request not found");
    throw new ApiError(409, `This request is already ${existing.status}`);
  }
  res.json({ success: true, request: centerRequestView(request) });
});

// ---------- super admin ----------

// GET /api/center-payments/all?status=pending|approved|declined|cancelled|all  (super admin)
export const listCenterPayments = asyncHandler(async (req, res) => {
  const status = req.query.status || "pending";
  if (!["pending", "approved", "declined", "cancelled", "all"].includes(status)) {
    throw new ApiError(400, "Invalid status");
  }
  const filter = {};
  if (status !== "all") filter.status = status;

  const requests = await CenterPayment.find(filter)
    .select("-holdsTrx -__v")
    .populate("center", "name phone plan status subscriptionEndsAt")
    .populate("requestedBy", "name phone")
    .sort({ createdAt: status === "pending" ? 1 : -1 })
    .limit(200);

  res.json({
    success: true,
    count: requests.length,
    requests: requests.map((r) => ({
      ...centerRequestView(r),
      wasDeclined: Boolean(r.wasDeclined),
      center: r.center,
      requestedBy: r.requestedBy,
    })),
  });
});

// GET /api/center-payments/pending-count  (super admin) -> number for the Payments menu badge
export const pendingCenterCount = asyncHandler(async (req, res) => {
  const count = await CenterPayment.countDocuments({ status: "pending" });
  res.json({ success: true, count });
});

// PATCH /api/center-payments/:id/approve  { amount }  (super admin)
// The super admin checks the bKash/Nagad account, enters the amount that really arrived,
// and the center gets 30 more days from today or from its current paid-until date.
export const approveCenterPayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new ApiError(400, "Invalid payment request");
  const amount = Math.round(Number(req.body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, "amount must be a positive number");

  // Claim the request first: only one approval can win, even with two clicks
  const request = await CenterPayment.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: { status: "approved", reviewedBy: req.user._id, reviewedAt: new Date(), recordedAmount: amount } },
    { new: true }
  ).select("-holdsTrx -__v");

  if (!request) {
    const existing = await CenterPayment.findOne({ _id: id }).select("status");
    if (!existing) throw new ApiError(404, "Payment request not found");
    throw new ApiError(409, `This request is already ${existing.status}`);
  }

  const now = new Date();
  // One atomic update on the center: two approvals at the same time both add their days
  const center = await Center.findOneAndUpdate(
    { _id: request.center },
    [
      {
        $set: {
          subscriptionEndsAt: {
            $add: [
              { $cond: [{ $gt: ["$subscriptionEndsAt", now] }, "$subscriptionEndsAt", now] },
              PERIOD_DAYS * DAY,
            ],
          },
        },
      },
    ],
    { new: true, updatePipeline: true }
  ).select("name plan status subscriptionEndsAt");

  if (!center) {
    // Put the request back so the record is not lost
    await CenterPayment.updateOne(
      { _id: request._id, status: "approved", recordedAmount: amount },
      { $set: { status: "pending" }, $unset: { reviewedBy: "", reviewedAt: "", recordedAmount: "" } }
    );
    throw new ApiError(404, "The center for this payment no longer exists");
  }

  await CenterPayment.updateOne({ _id: request._id }, { $set: { paidUntil: center.subscriptionEndsAt } });
  request.paidUntil = center.subscriptionEndsAt;

  res.json({
    success: true,
    request: centerRequestView(request),
    center: {
      _id: center._id,
      name: center.name,
      plan: center.plan,
      status: center.status,
      subscriptionEndsAt: center.subscriptionEndsAt,
    },
  });
});

// PATCH /api/center-payments/:id/decline  { reason }  (super admin)
// The paid-until date stays as it is. The reason is shown to the center admin.
export const declineCenterPayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new ApiError(400, "Invalid payment request");
  const reason = String(req.body.reason ?? "").trim();
  if (!reason) throw new ApiError(400, "Write a reason so the center knows why");
  if (reason.length > 300) throw new ApiError(400, "Reason must be 300 characters or less");

  const request = await CenterPayment.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: { status: "declined", reason, holdsTrx: false, reviewedBy: req.user._id, reviewedAt: new Date() } },
    { new: true }
  ).select("-holdsTrx -__v");

  if (!request) {
    const existing = await CenterPayment.findOne({ _id: id }).select("status");
    if (!existing) throw new ApiError(404, "Payment request not found");
    throw new ApiError(409, `This request is already ${existing.status}`);
  }
  res.json({ success: true, request: centerRequestView(request) });
});

// GET /api/center-payments/settings  (super admin)
export const getPaymentSettings = asyncHandler(async (req, res) => {
  const platform = await getPlatform();
  res.json({
    success: true,
    settings: {
      bkashNumber: platform.bkashNumber || "",
      bkashType: platform.bkashType || "personal",
      nagadNumber: platform.nagadNumber || "",
      nagadType: platform.nagadType || "personal",
    },
  });
});

// PATCH /api/center-payments/settings  { bkashNumber?, bkashType?, nagadNumber?, nagadType? }  (super admin)
// Numbers where centers send their plan fee. Empty string removes a number.
export const updatePaymentSettings = asyncHandler(async (req, res) => {
  const platform = await getPlatform();

  for (const key of ["bkash", "nagad"]) {
    const numKey = `${key}Number`;
    const typeKey = `${key}Type`;
    if (req.body[numKey] !== undefined) {
      const num = String(req.body[numKey] ?? "").trim();
      if (num && !PHONE_RX.test(num)) {
        throw new ApiError(400, `${METHOD_NAME[key]} number must be 11 digits and start with 01`);
      }
      platform[numKey] = num;
    }
    if (req.body[typeKey] !== undefined) {
      if (!PAY_TYPES.includes(req.body[typeKey])) throw new ApiError(400, "Account type must be personal or merchant");
      platform[typeKey] = req.body[typeKey];
    }
  }

  await platform.save();
  res.json({
    success: true,
    settings: {
      bkashNumber: platform.bkashNumber || "",
      bkashType: platform.bkashType || "personal",
      nagadNumber: platform.nagadNumber || "",
      nagadType: platform.nagadType || "personal",
    },
  });
});
