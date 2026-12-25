import { Router } from "express";
import { listExpenses, createExpense, deleteExpense } from "../controllers/expense.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect, authorize("admin"));

router.route("/").get(listExpenses).post(createExpense);
router.delete("/:id", deleteExpense);

export default router;
