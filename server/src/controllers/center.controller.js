import Center from "../models/Center.js";
import { PLAN_KEYS } from "../config/plans.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const PAY_TYPES = ["personal", "merchant"];
const PHONE_RX = /^01\d{9}$/;

const centerView = (c) => ({
  name: c.name,
  phone: c.phone,
  address: c.address,
  plan: c.plan,
  status: c.status,
  requestedPlan: c.requestedPlan || null,
  bkashNumber: c.bkashNumber || "",
  bkashType: c.bkashType || "personal",
  nagadNumber: c.nagadNumber || "",
  nagadType: c.nagadType || "personal",
});

// GET /api/center  (admin: own center details)
export const getCenter = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center).select(
    "name phone address plan status requestedPlan bkashNumber bkashType nagadNumber nagadType"
  );
  if (!center) throw new ApiError(404, "Center not found");
  res.json({ success: true, center: centerView(center) });
});

// PATCH /api/center   { name?, phone?, address?, bkashNumber?, bkashType?, nagadNumber?, nagadType? }
export const updateCenter = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center);
  if (!center) throw new ApiError(404, "Center not found");

  const { name, phone, address } = req.body;
  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, "Center name cannot be empty");
    center.name = String(name).trim();
  }
  if (phone !== undefined) center.phone = String(phone).trim();
  if (address !== undefined) center.address = String(address).trim();

  // Payment numbers for parent fee payments (empty string removes the number)
  for (const key of ["bkash", "nagad"]) {
    const numKey = `${key}Number`;
    const typeKey = `${key}Type`;
    if (req.body[numKey] !== undefined) {
      const num = String(req.body[numKey] ?? "").trim();
      if (num && !PHONE_RX.test(num)) {
        throw new ApiError(400, `${key === "bkash" ? "bKash" : "Nagad"} number must be 11 digits and start with 01`);
      }
      center[numKey] = num;
    }
    if (req.body[typeKey] !== undefined) {
      if (!PAY_TYPES.includes(req.body[typeKey])) throw new ApiError(400, "Account type must be personal or merchant");
      center[typeKey] = req.body[typeKey];
    }
  }

  await center.save();
  res.json({ success: true, center: centerView(center) });
});

// PATCH /api/center/plan-request   { plan }  (plan: null cancels the request)
export const requestPlanChange = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center).select(
    "name phone address plan status requestedPlan bkashNumber bkashType nagadNumber nagadType"
  );
  if (!center) throw new ApiError(404, "Center not found");

  // Pending and suspended centers are already blocked by assertCenterAccess.
  // An unpaid center is locked by the payment check in protect, so only a paid center reaches here.
  const { plan } = req.body;
  if (plan === null) {
    center.requestedPlan = null;
  } else {
    if (!PLAN_KEYS.includes(plan)) throw new ApiError(400, `plan must be one of: ${PLAN_KEYS.join(", ")}`);
    if (plan === center.plan) throw new ApiError(400, "Your center already uses this plan");
    center.requestedPlan = plan;
  }
  await center.save();
  res.json({ success: true, center: centerView(center) });
});
