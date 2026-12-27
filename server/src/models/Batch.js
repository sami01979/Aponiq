import mongoose from "mongoose";

export const DAY_KEYS = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// One period of the timetable: a teacher, a subject and a time
const slotSchema = new mongoose.Schema({
  subject: { type: String, trim: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  days: [{ type: String, enum: DAY_KEYS }], // empty = every day the batch runs
  startTime: { type: String, required: true, match: HHMM },
  endTime: { type: String, required: true, match: HHMM },
});

const batchSchema = new mongoose.Schema(
  {
    center: { type: mongoose.Schema.Types.ObjectId, ref: "Center", required: true, index: true },
    name: { type: String, required: true, trim: true },
    subject: { type: String, trim: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // class teacher
    days: [{ type: String, enum: DAY_KEYS }],
    startTime: { type: String, match: HHMM },
    endTime: { type: String, match: HHMM },
    monthlyFee: { type: Number, default: 0, min: 0 },
    slots: [slotSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

batchSchema.index({ center: 1, isActive: 1 });
batchSchema.index({ center: 1, teacher: 1 });
batchSchema.index({ center: 1, "slots.teacher": 1 });

// Class teacher or any period teacher
batchSchema.methods.hasTeacher = function (userId) {
  const id = String(userId);
  return String(this.teacher) === id || this.slots.some((s) => String(s.teacher) === id);
};

batchSchema.statics.teacherFilter = (userId) => ({
  $or: [{ teacher: userId }, { "slots.teacher": userId }],
});

export default mongoose.model("Batch", batchSchema);