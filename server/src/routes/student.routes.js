import { Router } from "express";
import {
  createStudent,
  listStudents,
  myChildren,
  getStudent,
  updateStudent,
  deleteStudent,
  studentUsage,
} from "../controllers/student.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

// These must come before "/:id"
router.get("/my", authorize("parent"), myChildren);
router.get("/usage", authorize("admin"), studentUsage);

router.route("/").post(authorize("admin"), createStudent).get(authorize("admin"), listStudents);

router
  .route("/:id")
  .get(authorize("admin"), getStudent)
  .patch(authorize("admin"), updateStudent)
  .delete(authorize("admin"), deleteStudent);

export default router;