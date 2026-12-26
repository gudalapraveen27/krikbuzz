import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/authMiddleware.js";
import { simulateMatch } from "../controllers/matchController.js";
import { asyncHandler } from "../utils/asyncHandler.js";
const router = Router();
router.post("/matches/:id/simulate", requireAuth, requireAdmin, asyncHandler(simulateMatch));
export default router;
