import mongoose from "mongoose";

// One message in the conversation between a center (admin) and one parent.
const messageSchema = new mongoose.Schema(
  {
    center: { type: mongoose.Schema.Types.ObjectId, ref: "Center", required: true, index: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: { type: String, enum: ["admin", "parent"], required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    readByParent: { type: Boolean, default: false },
    readByAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);

messageSchema.index({ center: 1, parent: 1, createdAt: -1 });
// Fast unread counts for the notification badge
messageSchema.index({ center: 1, senderRole: 1, readByAdmin: 1 });
messageSchema.index({ center: 1, parent: 1, readByParent: 1 });

export default mongoose.model("Message", messageSchema);
