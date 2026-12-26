import mongoose from "mongoose";

// A parent's claim that they sent a fee payment with bKash or Nagad.
// The money goes to the center's own number. The center admin checks the account and approves or declines.
const paymentRequestSchema = new mongoose.Schema(
  {
    center: { type: mongoose.Schema.Types.ObjectId, ref: "Center", required: true, index: true },
    fee: { type: mongoose.Schema.Types.ObjectId, ref: "Fee", required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Amount the parent was asked to pay (the due at the time they sent it)
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ["bkash", "nagad"], required: true },
    receiverNumber: { type: String, required: true }, // the center number shown to the parent
    receiverType: { type: String, enum: ["personal", "merchant"], default: "personal" },
    senderNumber: { type: String, required: true },
    trxId: { type: String, required: true }, // stored trimmed and in upper case

    status: { type: String, enum: ["pending", "approved", "declined", "cancelled"], default: "pending", index: true },
    // True while the request holds its TrxID (pending or approved). One TrxID can hold only once per center and method.
    holdsTrx: { type: Boolean, default: true },
    // True when the same TrxID was declined before this request was sent
    wasDeclined: { type: Boolean, default: false },

    // Amount the admin entered when approving (the money that really arrived)
    recordedAmount: { type: Number, min: 0 },
    reason: { type: String, trim: true, maxlength: 300 }, // why the admin declined it
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

// One waiting request per fee, so a parent cannot send money twice for the same month
paymentRequestSchema.index({ fee: 1 }, { unique: true, partialFilterExpression: { status: "pending" } });
// The same TrxID cannot be pending or approved twice in one center with the same method
paymentRequestSchema.index({ center: 1, method: 1, trxId: 1 }, { unique: true, partialFilterExpression: { holdsTrx: true } });

export default mongoose.model("PaymentRequest", paymentRequestSchema);
