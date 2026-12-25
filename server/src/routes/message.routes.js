import { Router } from "express";
import {
  unreadCount,
  listThreads,
  getThread,
  sendMessage,
} from "../controllers/message.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";

const router = Router();

router.use(protect);

router.get("/unread", authorize("admin", "parent"), unreadCount);
router.get("/threads", authorize("admin"), listThreads);
router.get("/thread/:parentId", authorize("admin", "parent"), getThread);
router.post("/", authorize("admin", "parent"), sendMessage);

export default router;
