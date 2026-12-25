import { Router } from "express";
import { listCenters, overview, updateCenter } from "../controllers/superadmin.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect, authorize("superadmin"));

router.get("/overview", overview);
router.get("/centers", listCenters);
router.patch("/centers/:id", updateCenter);

export default router;