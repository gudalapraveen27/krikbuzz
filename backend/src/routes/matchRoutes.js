import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  getMatches, getMatchBalls, getMatchDetails, createMatchPrediction, matchLeaderboard,
  matchChat, createChatMessage, askMatchQuestion, simulateMatch
} from "../controllers/matchController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";

const router = Router();
router.get("/", asyncHandler(getMatches));
router.get("/:id", asyncHandler(getMatchDetails));
router.get("/:id/balls", asyncHandler(getMatchBalls));
router.post("/:id/predictions", requireAuth, asyncHandler(createMatchPrediction));
router.get("/:id/leaderboard", asyncHandler(matchLeaderboard));
router.get("/:id/chat", asyncHandler(matchChat));
router.post("/:id/chat", requireAuth, asyncHandler(createChatMessage));
router.post("/:id/ask", requireAuth, asyncHandler(askMatchQuestion));
router.post("/:id/simulate", requireAuth, requireAdmin, asyncHandler(simulateMatch));
export default router;
