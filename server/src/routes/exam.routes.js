import { Router } from "express";
import {
  createExam,
  listExams,
  getExam,
  saveResults,
  deleteExam,
  studentResults,
} from "../controllers/exam.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

// Must come before "/:id"
router.get("/student/:studentId", authorize("admin", "parent"), studentResults);

router.route("/").post(authorize("admin", "teacher"), createExam).get(authorize("admin", "teacher"), listExams);

router.route("/:id").get(authorize("admin", "teacher"), getExam).delete(authorize("admin", "teacher"), deleteExam);

router.put("/:id/results", authorize("admin", "teacher"), saveResults);

export default router;