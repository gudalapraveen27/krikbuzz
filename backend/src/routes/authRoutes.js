import { Router } from "express";
import { loginUser, signupUser } from "../controllers/authController.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authRateLimit } from "../middleware/rateLimitMiddleware.js";
const router = Router();
router.post("/signup", authRateLimit, asyncHandler(signupUser));
router.post("/login", authRateLimit, asyncHandler(loginUser));
export default router;
