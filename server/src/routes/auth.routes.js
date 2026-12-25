import { Router } from "express";
import {
  registerCenter,
  login,
  logout,
  me,
  updateMe,
  changePassword,
  loginWithLink,
} from "../controllers/auth.controller.js";
import { protect } from "../middleware/auth.js";
import { loginLimiter, registerLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post("/register-center", registerLimiter, registerCenter);
router.post("/login", loginLimiter, login);
router.post("/login-link", loginLimiter, loginWithLink);
router.post("/logout", logout);
router.get("/me", protect, me);
router.patch("/me", protect, updateMe);
router.post("/change-password", protect, changePassword);

export default router;
