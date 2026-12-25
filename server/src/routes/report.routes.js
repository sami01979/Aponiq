import { Router } from "express";
import { centerReport } from "../controllers/report.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.get("/", protect, authorize("admin"), centerReport);

export default router;
