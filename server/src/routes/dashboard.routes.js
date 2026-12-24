import { Router } from "express";
import { adminDashboard, teacherDashboard } from "../controllers/dashboard.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.get("/admin", protect, authorize("admin"), adminDashboard);
router.get("/teacher", protect, authorize("teacher"), teacherDashboard);

export default router;