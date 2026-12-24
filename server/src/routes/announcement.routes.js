import { Router } from "express";
import {
  createAnnouncement,
  listAnnouncements,
  deleteAnnouncement,
} from "../controllers/announcement.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

router.get("/", authorize("admin", "teacher", "parent"), listAnnouncements);
router.post("/", authorize("admin"), createAnnouncement);
router.delete("/:id", authorize("admin"), deleteAnnouncement);

export default router;