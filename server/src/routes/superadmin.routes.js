import { Router } from "express";
import { listCenters, overview, remindCenter, remindUnpaid, updateCenter } from "../controllers/superadmin.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect, authorize("superadmin"));

router.get("/overview", overview);
router.get("/centers", listCenters);
router.patch("/centers/:id", updateCenter);
router.post("/centers/:id/remind", remindCenter);
router.post("/remind-unpaid", remindUnpaid);

export default router;