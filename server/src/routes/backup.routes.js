import { Router } from "express";
import { exportBackup, restoreBackup } from "../controllers/backup.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect, authorize("admin"));

router.get("/", exportBackup);
router.post("/restore", restoreBackup);

export default router;
