import crypto from "crypto";
import Center from "../models/Center.js";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { signToken, setAuthCookie } from "../utils/generateToken.js";
import { assertCenterAccess, isCenterLocked } from "../utils/centerAccess.js";
import { PLANS, PLAN_KEYS } from "../config/plans.js";

const publicUser = (u, center) => ({
  id: u._id,
  center: u.center,
  centerName: center?.name,
  centerPlan: PLANS[center?.plan] ? center.plan : "basic",
  messagesEnabled: PLANS[center?.plan] ? PLANS[center.plan].messages : PLANS.basic.messages,
  // True when the center is approved but its plan fee is not paid yet (features are locked)
  centerLocked: center ? isCenterLocked(center) : false,
  subscriptionEndsAt: center?.subscriptionEndsAt || null,
  name: u.name,
  phone: u.phone,
  email: u.email,
  role: u.role,
});

const centerInfoOf = async (u) =>
  u.center ? await Center.findById(u.center).select("name plan status subscriptionEndsAt") : null;

// POST /api/auth/register-center
export const registerCenter = asyncHandler(async (req, res) => {
  const { centerName, name, phone, password } = req.body;

  if (!centerName || !name || !phone || !password) {
    throw new ApiError(400, "centerName, name, phone and password are required");
  }
  if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters");
  const cleanPhone = String(phone).trim();
  if (!/^01\d{9}$/.test(cleanPhone)) {
    throw new ApiError(400, "Phone number must be 11 digits and start with 01");
  }
  if (await User.findOne({ phone: cleanPhone })) throw new ApiError(409, "Phone already registered");

  // The plan the center picked on the signup form. Pending centers keep it for the super admin to see.
  const plan = req.body.plan === undefined || req.body.plan === "" ? "basic" : req.body.plan;
  if (!PLAN_KEYS.includes(plan)) throw new ApiError(400, `plan must be one of: ${PLAN_KEYS.join(", ")}`);

  const center = await Center.create({ name: String(centerName).trim(), phone: cleanPhone, plan }); // status: pending
  try {
    await User.create({
      center: center._id,
      name: String(name).trim(),
      phone: cleanPhone,
      password,
      role: "admin",
    });
  } catch (err) {
    // Do not leave a pending center with no admin behind
    await Center.deleteOne({ _id: center._id });
    if (err.code === 11000) throw new ApiError(409, "Phone already registered");
    throw err;
  }

  res.status(201).json({
    success: true,
    message: "Registration received. Your center will be activated after approval.",
  });
});

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) throw new ApiError(400, "Phone and password are required");

  const user = await User.findOne({ phone }).select("+password");
  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, "Wrong phone or password");
  }
  if (!user.isActive) throw new ApiError(403, "Account is disabled", "SESSION_ENDED");
  await assertCenterAccess(user);

  setAuthCookie(res, signToken(user._id));
  res.json({ success: true, user: publicUser(user, await centerInfoOf(user)) });
});

// POST /api/auth/login-link   { token }
// Signs the parent in from the one-time WhatsApp link. The link works once.
export const loginWithLink = asyncHandler(async (req, res) => {
  const token = String(req.body.token || "");
  if (!/^[a-f0-9]{64}$/.test(token)) throw new ApiError(400, "This sign-in link is not valid");

  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({ loginTokenHash: hash, loginTokenExp: { $gt: new Date() } }).select(
    "+loginTokenHash"
  );
  if (!user) throw new ApiError(401, "This sign-in link is not valid or has expired. Ask your center for a new link.");
  if (!user.isActive) throw new ApiError(403, "Account is disabled", "SESSION_ENDED");
  await assertCenterAccess(user);

  await User.updateOne({ _id: user._id }, { $unset: { loginTokenHash: 1, loginTokenExp: 1 } });

  setAuthCookie(res, signToken(user._id));
  res.json({ success: true, user: publicUser(user, await centerInfoOf(user)) });
});

// POST /api/auth/logout
export const logout = (req, res) => {
  res.clearCookie("token");
  res.json({ success: true, message: "Logged out" });
};

// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: publicUser(req.user, await centerInfoOf(req.user)) });
});

// PATCH /api/auth/me   { name?, phone?, email? }
export const updateMe = asyncHandler(async (req, res) => {
  // req.user is a plain object from the auth query, so load the document to save it
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(401, "Account not available");
  const { name, phone, email } = req.body;

  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, "name cannot be empty");
    user.name = String(name).trim();
  }
  if (phone !== undefined) {
    const next = String(phone).trim();
    if (!next) throw new ApiError(400, "phone cannot be empty");
    if (next !== user.phone) {
      if (await User.exists({ phone: next, _id: { $ne: user._id } })) {
        throw new ApiError(409, "Phone already registered");
      }
      user.phone = next;
    }
  }
  if (email !== undefined) user.email = String(email).trim();

  await user.save();
  res.json({ success: true, user: publicUser(user, await centerInfoOf(user)) });
});

// POST /api/auth/change-password   { currentPassword, newPassword }
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw new ApiError(400, "currentPassword and newPassword are required");
  }
  if (String(newPassword).length < 6) throw new ApiError(400, "New password must be at least 6 characters");

  const user = await User.findById(req.user._id).select("+password");
  if (!user || !(await user.matchPassword(String(currentPassword)))) {
    throw new ApiError(401, "Current password is wrong");
  }

  user.password = String(newPassword);
  await user.save();
  res.json({ success: true, message: "Password changed" });
});