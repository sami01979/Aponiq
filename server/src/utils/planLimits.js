import Center from "../models/Center.js";
import Student from "../models/Student.js";
import Batch from "../models/Batch.js";
import { PLANS } from "../config/plans.js";
import { ApiError } from "./ApiError.js";

const planOf = (center) => (PLANS[center?.plan] ? center.plan : "basic");

export const getCenterPlan = async (centerId) => {
  const center = await Center.findById(centerId).select("plan");
  const key = planOf(center);
  return { key, ...PLANS[key] };
};

export const getUsage = async (centerId) => {
  const center = await Center.findById(centerId).select("plan");
  const plan = planOf(center);
  const limit = PLANS[plan].maxStudents;
  const count = await Student.countDocuments({ center: centerId, isActive: true });
  return {
    plan,
    limit,
    count,
    maxBatches: PLANS[plan].maxBatches,
    messages: PLANS[plan].messages,
  };
};

export const assertCanAddStudent = async (centerId) => {
  const { plan, limit, count } = await getUsage(centerId);
  if (limit !== null && count >= limit) {
    throw new ApiError(
      403,
      `Your ${PLANS[plan].label} plan allows up to ${limit} students. Please upgrade your plan to add more.`
    );
  }
};

export const assertCanAddBatch = async (centerId) => {
  const plan = await getCenterPlan(centerId);
  const count = await Batch.countDocuments({ center: centerId });
  if (count >= plan.maxBatches) {
    throw new ApiError(
      403,
      `Your ${plan.label} plan allows up to ${plan.maxBatches} batches. Please upgrade your plan to add more.`
    );
  }
};

export const assertMessagesAllowed = async (centerId) => {
  const plan = await getCenterPlan(centerId);
  if (!plan.messages) {
    throw new ApiError(
      403,
      `Messages are not included in the ${plan.label} plan. Please upgrade your plan to send messages.`
    );
  }
};
