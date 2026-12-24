import mongoose from "mongoose";

const examSchema = new mongoose.Schema(
  {
    center: { type: mongoose.Schema.Types.ObjectId, ref: "Center", required: true, index: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    name: { type: String, required: true, trim: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    totalMarks: { type: Number, required: true, min: 1 },
    passMarks: { type: Number, min: 0 },
    results: [
      {
        _id: false,
        student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
        marks: { type: Number, default: null, min: 0 },
        absent: { type: Boolean, default: false },
      },
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

examSchema.index({ "results.student": 1, date: -1 });

export default mongoose.model("Exam", examSchema);