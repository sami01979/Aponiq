import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertCenterDoc, isCenterLocked } from "../utils/centerAccess.js";

// Routes a locked center may still use: own profile and the plan payment flow
const allowedWhenLocked = (req, user) => {
  const path = (req.originalUrl || req.url || "").split("?")[0];
  if (path === "/api/auth/me" || path === "/api/auth/change-password" || path === "/api/auth/logout") return true;
  if (user.role !== "admin") return false;
  if (path === "/api/center-payments" && (req.method === "GET" || req.method === "POST")) return true;
  if (/^\/api\/center-payments\/[^/]+$/.test(path) && req.method === "DELETE") return true;
  return false;
};

export const protect = asyncHandler(async (req, res, next) => {
  let token = req.cookies?.token;
  const header = req.headers.authorization;
  if (!token && header?.startsWith("Bearer ")) token = header.split(" ")[1];

  if (!token) throw new ApiError(401, "Not logged in");

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }
  if (!mongoose.isValidObjectId(decoded.id)) throw new ApiError(401, "Invalid or expired token");

  // One database round trip: the user and the center fields needed for access checks
  const [user] = await User.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(decoded.id) } },
    { $project: { password: 0, loginTokenHash: 0, loginTokenExp: 0 } },
    {
      $lookup: {
        from: "centers",
        localField: "center",
        foreignField: "_id",
        as: "_center",
        pipeline: [{ $project: { status: 1, plan: 1, subscriptionEndsAt: 1 } }],
      },
    },
    { $limit: 1 },
  ]);
  if (!user || !user.isActive) throw new ApiError(401, "Account not available");

  const center = user.role === "superadmin" ? null : assertCenterDoc(user._center[0] || null);
  delete user._center;

  if (isCenterLocked(center) && !allowedWhenLocked(req, user)) {
    throw new ApiError(
      403,
      "Your center plan fee is not paid yet. Pay the plan fee to unlock all features.",
      "PAYMENT_REQUIRED"
    );
  }

  req.user = user;
  req.center = center;
  next();
});
