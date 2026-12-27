import { Router } from "express";
import {
  approveCenterPayment,
  cancelCenterPayment,
  createCenterPayment,
  declineCenterPayment,
  getPaymentSettings,
  listCenterPayments,
  paymentInfo,
  pendingCenterCount,
  updatePaymentSettings,
} from "../controllers/centerPayment.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

// Center admin: see the Pathoniq payment numbers, send a payment, cancel it while it waits
router.get("/", authorize("admin"), paymentInfo);
router.post("/", authorize("admin"), createCenterPayment);
router.delete("/:id", authorize("admin"), cancelCenterPayment);

// Super admin: set where centers pay, check center payments, approve or decline them
router.get("/settings", authorize("superadmin"), getPaymentSettings);
router.patch("/settings", authorize("superadmin"), updatePaymentSettings);
router.get("/all", authorize("superadmin"), listCenterPayments);
router.get("/pending-count", authorize("superadmin"), pendingCenterCount);
router.patch("/:id/approve", authorize("superadmin"), approveCenterPayment);
router.patch("/:id/decline", authorize("superadmin"), declineCenterPayment);

export default router;
