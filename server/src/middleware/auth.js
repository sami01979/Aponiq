import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertCenterAccess, isCenterLocked } from "../utils/centerAccess.js";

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

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) throw new ApiError(401, "Account not available");

  const center = await assertCenterAccess(user);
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
