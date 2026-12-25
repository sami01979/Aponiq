import { Router } from "express";
import { getCenter, updateCenter } from "../controllers/center.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect, authorize("admin"));

router.get("/", getCenter);
router.patch("/", updateCenter);

export default router;
