import Center from "../models/Center.js";
import { ApiError } from "./ApiError.js";

// True while the center has paid time left (paid-until date is in the future)
export const isCenterPaid = (center, now = new Date()) =>
  Boolean(center?.subscriptionEndsAt && center.subscriptionEndsAt > now);

// An approved center that has no paid time left can log in, but all features stay
// locked until Pathoniq approves its plan fee payment.
export const isCenterLocked = (center, now = new Date()) =>
  Boolean(center && center.status === "active" && !isCenterPaid(center, now));

// Blocks centers that are not approved yet. Returns the center for other checks.
// Works on a plain object (from an aggregation) and on a Mongoose document.
export const assertCenterDoc = (center) => {
  if (!center) throw new ApiError(403, "Center not found", "SESSION_ENDED");
  if (center.status === "pending") throw new ApiError(403, "Your center is awaiting approval", "SESSION_ENDED");
  if (center.status === "suspended") throw new ApiError(403, "Your center is suspended. Please contact support", "SESSION_ENDED");
  return center;
};

export const assertCenterAccess = async (user) => {
  if (user.role === "superadmin") return null;

  const center = await Center.findById(user.center).select("status plan subscriptionEndsAt");
  return assertCenterDoc(center);
};
