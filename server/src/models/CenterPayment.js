import mongoose from "mongoose";
import { PLAN_KEYS } from "../config/plans.js";

// A center admin's claim that they sent the monthly plan fee to Pathoniq with bKash or Nagad.
// The super admin checks the account and approves or declines it.
const centerPaymentSchema = new mongoose.Schema(
  {
    center: { type: mongoose.Schema.Types.ObjectId, ref: "Center", required: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Plan and amount at the time the center sent the payment (one month)
    plan: { type: String, enum: PLAN_KEYS, required: true },
    amount: { type: Number, required: true, min: 1 },

    method: { type: String, enum: ["bkash", "nagad"], required: true },
    receiverNumber: { type: String, required: true }, // the Pathoniq number shown to the center
    receiverType: { type: String, enum: ["personal", "merchant"], default: "personal" },
    senderNumber: { type: String, required: true },
    trxId: { type: String, required: true }, // stored trimmed and in upper case

    status: { type: String, enum: ["pending", "approved", "declined", "cancelled"], default: "pending", index: true },
    // True while the request holds its TrxID (pending or approved). One TrxID can hold only once per method.
    holdsTrx: { type: Boolean, default: true },
    // True when the same TrxID was declined before this request was sent
    wasDeclined: { type: Boolean, default: false },

    // Amount the super admin entered when approving (the money that really arrived)
    recordedAmount: { type: Number, min: 0 },
    reason: { type: String, trim: true, maxlength: 300 }, // why the super admin declined it
    paidUntil: { type: Date }, // new paid-until date after approval
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

// One waiting payment per center, so a center cannot send money twice
centerPaymentSchema.index({ center: 1 }, { unique: true, partialFilterExpression: { status: "pending" } });
// The same TrxID cannot be pending or approved twice with the same method
centerPaymentSchema.index({ method: 1, trxId: 1 }, { unique: true, partialFilterExpression: { holdsTrx: true } });

export default mongoose.model("CenterPayment", centerPaymentSchema);
