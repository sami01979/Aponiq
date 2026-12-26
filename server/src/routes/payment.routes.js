import { Router } from "express";
import {
  approvePayment,
  cancelPayment,
  createPayment,
  declinePayment,
  listPayments,
  pendingCount,
} from "../controllers/payment.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

// Parent: send a payment claim and cancel it while it waits
router.post("/", authorize("parent"), createPayment);
router.delete("/:id", authorize("parent"), cancelPayment);

// Admin: check, approve or decline parent payments
router.get("/", authorize("admin"), listPayments);
router.get("/pending-count", authorize("admin"), pendingCount);
router.patch("/:id/approve", authorize("admin"), approvePayment);
router.patch("/:id/decline", authorize("admin"), declinePayment);

export default router;
