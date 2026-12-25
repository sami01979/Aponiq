import mongoose from "mongoose";

export const EXPENSE_CATEGORIES = ["rent", "salary", "utility", "materials", "marketing", "other"];

// Money the center spends in one month (rent, salary and so on)
const expenseSchema = new mongoose.Schema(
  {
    center: { type: mongoose.Schema.Types.ObjectId, ref: "Center", required: true, index: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: EXPENSE_CATEGORIES, default: "other" },
    amount: { type: Number, required: true, min: 1 },
    note: { type: String, trim: true, maxlength: 300 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

expenseSchema.index({ center: 1, month: -1 });

export default mongoose.model("Expense", expenseSchema);
