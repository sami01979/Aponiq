import mongoose from "mongoose";

// Settings of the Pathoniq platform itself (one document, key "platform").
// Payment numbers are the bKash/Nagad accounts where centers send their plan fee.
const platformSettingSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "platform" },
    bkashNumber: { type: String, trim: true, default: "" },
    bkashType: { type: String, enum: ["personal", "merchant"], default: "personal" },
    nagadNumber: { type: String, trim: true, default: "" },
    nagadType: { type: String, enum: ["personal", "merchant"], default: "personal" },
  },
  { timestamps: true }
);

export default mongoose.model("PlatformSetting", platformSettingSchema);
