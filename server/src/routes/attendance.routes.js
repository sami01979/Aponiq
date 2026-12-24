import { Router } from "express";
import {
  markAttendance,
  getBatchAttendance,
  studentAttendance,
} from "../controllers/attendance.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

// Student attendance is taken by teachers only. Center admins take teacher attendance.
router.post("/", authorize("teacher"), markAttendance);
router.get("/", authorize("teacher"), getBatchAttendance);
router.get("/student/:studentId", authorize("parent"), studentAttendance);

export default router;