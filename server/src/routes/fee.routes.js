import { Router } from "express";
import {
  generateFees,
  getReceipt,
  listFees,
  recordPayment,
  studentFees,
  feeReminders,
  sendFeeReminders,
} from "../controllers/fee.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

router.get("/student/:studentId", authorize("admin", "parent"), studentFees);

router.get("/reminders", authorize("admin"), feeReminders);
router.post("/reminders/send", authorize("admin"), sendFeeReminders);

router.post("/generate", authorize("admin"), generateFees);
router.get("/", authorize("admin"), listFees);
router.post("/:id/pay", authorize("admin"), recordPayment);
router.get("/:id/receipt", authorize("admin"), getReceipt);

export default router;