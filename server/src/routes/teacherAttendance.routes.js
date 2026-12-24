import { Router } from "express";
import {
  getTeacherAttendance,
  markTeacherAttendance,
} from "../controllers/teacherAttendance.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect, authorize("admin"));

router.route("/").get(getTeacherAttendance).post(markTeacherAttendance);

export default router;
