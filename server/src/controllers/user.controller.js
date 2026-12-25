import crypto from "crypto";
import User from "../models/User.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const MANAGEABLE = ["teacher", "parent"];
const LOGIN_LINK_HOURS = 24;

// POST /api/users/:id/login-link  (admin) -> a one-time sign-in link for a parent, valid for 24 hours
// The admin sends the link on WhatsApp. The parent taps it and is signed in, with no password.
export const createLoginLink = asyncHandler(async (req, res) => {
  const parent = await User.findOne({ _id: req.params.id, center: req.user.center, role: "parent" }).select("_id name phone isActive");
  if (!parent) throw new ApiError(404, "Parent not found");
  if (!parent.isActive) throw new ApiError(400, "This account is disabled");

  const raw = crypto.randomBytes(32).toString("hex");
  const hash = crypto.createHash("sha256").update(raw).digest("hex");
  const expiresAt = new Date(Date.now() + LOGIN_LINK_HOURS * 60 * 60 * 1000);

  await User.updateOne({ _id: parent._id }, { $set: { loginTokenHash: hash, loginTokenExp: expiresAt } });

  res.json({
    success: true,
    url: `${env.clientUrl}/login-link?token=${raw}`,
    expiresAt,
    parent: { name: parent.name, phone: parent.phone },
  });
});

// /api/users
export const createUser = asyncHandler(async (req, res) => {
  const { name, phone, email, password, role } = req.body;

  if (!name || !phone || !password || !role) {
    throw new ApiError(400, "name, phone, password and role are required");
  }
  if (!MANAGEABLE.includes(role)) {
    throw new ApiError(400, `role must be one of: ${MANAGEABLE.join(", ")}`);
  }
  if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters");
  if (await User.findOne({ phone })) throw new ApiError(409, "Phone already registered");

  const user = await User.create({
    center: req.user.center,
    name,
    phone,
    email,
    password,
    role,
  });

  user.password = undefined;
  res.status(201).json({ success: true, user });
});

// /api/users
export const listUsers = asyncHandler(async (req, res) => {
  const { role, search } = req.query;
  const filter = { center: req.user.center, role: { $in: MANAGEABLE } };

  if (role) {
    if (!MANAGEABLE.includes(role)) throw new ApiError(400, "Invalid role");
    filter.role = role;
  }
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { phone: rx }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: users.length, users });
});

// /api/users/:id
export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id,
    center: req.user.center,
    role: { $in: MANAGEABLE },
  }).select("+password");

  if (!user) throw new ApiError(404, "User not found");

  const { name, phone, email, isActive, password } = req.body;
  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, "name cannot be empty");
    user.name = name;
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
  if (isActive !== undefined) user.isActive = isActive;
  if (password) {
    if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters");
    user.password = password;
  }

  await user.save();
  user.password = undefined;
  res.json({ success: true, user });
});