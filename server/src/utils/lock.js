import crypto from "crypto";
import Center from "../models/Center.js";
import { ApiError } from "./ApiError.js";

const LEASE_MS = 15000;
const WAIT_MS = 3000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Run work while holding a lock on one center.
// Requests for the same center run one after the other, so a check
// (plan limit, next roll number) stays true until the change is saved.
// The lock frees itself after 15 seconds if a request crashes.
export const withCenterLock = async (centerId, work) => {
  const token = crypto.randomUUID();
  const deadline = Date.now() + WAIT_MS;
  let held = false;

  while (!held) {
    const now = new Date();
    const got = await Center.findOneAndUpdate(
      { _id: centerId, $or: [{ lockUntil: { $exists: false } }, { lockUntil: { $lte: now } }] },
      { $set: { lockUntil: new Date(now.getTime() + LEASE_MS), lockToken: token } },
      { new: true, projection: { _id: 1 } }
    );
    if (got) held = true;
    else if (Date.now() > deadline) throw new ApiError(409, "The center is busy. Please try again.", "BUSY");
    else await sleep(20 + Math.random() * 30);
  }

  try {
    return await work();
  } finally {
    await Center.updateOne(
      { _id: centerId, lockToken: token },
      { $unset: { lockUntil: 1, lockToken: 1 } }
    );
  }
};
