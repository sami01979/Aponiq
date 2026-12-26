import Center from "../models/Center.js";
import { PLAN_KEYS } from "../config/plans.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const centerView = (c) => ({
  name: c.name,
  phone: c.phone,
  address: c.address,
  plan: c.plan,
  status: c.status,
  requestedPlan: c.requestedPlan || null,
});

// GET /api/center  (admin: own center details)
export const getCenter = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center).select("name phone address plan status requestedPlan");
  if (!center) throw new ApiError(404, "Center not found");
  res.json({ success: true, center: centerView(center) });
});

// PATCH /api/center   { name?, phone?, address? }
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

  await center.save();
  res.json({ success: true, center });
});

// PATCH /api/center/plan-request   { plan }  (plan: null cancels the request)
export const requestPlanChange = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center).select("name phone address plan status requestedPlan");
  if (!center) throw new ApiError(404, "Center not found");

  // Pending, suspended and expired centers are already blocked by assertCenterAccess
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
