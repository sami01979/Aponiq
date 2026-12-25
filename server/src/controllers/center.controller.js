import Center from "../models/Center.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// GET /api/center  (admin: own center details)
export const getCenter = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.user.center).select("name phone address plan status");
  if (!center) throw new ApiError(404, "Center not found");
  res.json({ success: true, center });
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
