import mongoose from "mongoose";
import { PLAN_KEYS } from "../config/plans.js";

const centerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    status: { type: String, enum: ["pending", "active", "suspended"], default: "pending" },
    subscriptionEndsAt: { type: Date },
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    plan: { type: String, enum: PLAN_KEYS, default: "basic" },
    // Plan the center admin asked to switch to. The super admin approves or clears it.
    requestedPlan: { type: String, enum: PLAN_KEYS, default: null },
    // Last time the super admin sent a payment reminder to this center
    paymentReminderAt: { type: Date },
    // Numbers that parents send coaching fees to. Empty means parents pay at the center.
    bkashNumber: { type: String, trim: true, default: "" },
    bkashType: { type: String, enum: ["personal", "merchant"], default: "personal" },
    nagadNumber: { type: String, trim: true, default: "" },
    nagadType: { type: String, enum: ["personal", "merchant"], default: "personal" },
    // Short lock used to keep plan limits and roll numbers correct when requests run at the same time
    lockUntil: { type: Date, select: false },
    lockToken: { type: String, select: false },
  },
  { timestamps: true }
);

export default mongoose.model("Center", centerSchema);