import Expense, { EXPENSE_CATEGORIES } from "../models/Expense.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const MONTH_RX = /^\d{4}-(0[1-9]|1[0-2])$/;

// GET /api/expenses?month=YYYY-MM  (admin) -> list and total for one month
export const listExpenses = asyncHandler(async (req, res) => {
  const { month } = req.query;
  if (!month || !MONTH_RX.test(month)) throw new ApiError(400, "month must be YYYY-MM");

  const expenses = await Expense.find({ center: req.user.center, month }).sort({ createdAt: -1 });
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  res.json({ success: true, count: expenses.length, total, expenses });
});

// POST /api/expenses  { month, title, amount, category?, note? }  (admin)
export const createExpense = asyncHandler(async (req, res) => {
  const { month, title, category = "other", note } = req.body;
  const amount = Math.round(Number(req.body.amount) * 100) / 100;

  if (!month || !MONTH_RX.test(month)) throw new ApiError(400, "month must be YYYY-MM");
  if (!String(title ?? "").trim()) throw new ApiError(400, "title is required");
  if (String(title).trim().length > 120) throw new ApiError(400, "title must be 120 characters or less");
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, "amount must be a positive number");
  if (amount > 100000000) throw new ApiError(400, "amount is too large");
  if (!EXPENSE_CATEGORIES.includes(category)) {
    throw new ApiError(400, `category must be one of: ${EXPENSE_CATEGORIES.join(", ")}`);
  }

  const expense = await Expense.create({
    center: req.user.center,
    month,
    title: String(title).trim(),
    category,
    amount,
    note: note ? String(note).trim().slice(0, 300) : undefined,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, expense });
});

// DELETE /api/expenses/:id  (admin)
export const deleteExpense = asyncHandler(async (req, res) => {
  const deleted = await Expense.findOneAndDelete({ _id: req.params.id, center: req.user.center });
  if (!deleted) throw new ApiError(404, "Expense not found");
  res.json({ success: true });
});
