import mongoose from "mongoose";

const announcementSchema = new mongoose.Schema(
  {
    center: { type: mongoose.Schema.Types.ObjectId, ref: "Center", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    audience: { type: String, enum: ["all", "parents", "teachers"], default: "all" },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", default: null }, // only for audience "parents"
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

announcementSchema.index({ center: 1, createdAt: -1 });

export default mongoose.model("Announcement", announcementSchema);