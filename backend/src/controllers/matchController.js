import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { getScoreboard } from "../services/scoreService.js";
import { createPrediction, getLeaderboard } from "../services/predictionService.js";
import { getChat, postChat } from "../services/chatService.js";
import { askMatch } from "../services/aiService.js";
import { recordBall, generateDelivery } from "../services/ballSimulator.js";
import { getSocketServer } from "../sockets/socketServer.js";
import { HttpError } from "../utils/HttpError.js";

export const getMatches = async (_req, res) => res.json(await Match.find().sort({ updatedAt: -1 }).lean());

export const getMatchBalls = async (req, res) => {
  const since = req.query.since === undefined ? 0 : Number(req.query.since);
  if (!Number.isSafeInteger(since) || since < 0) throw new HttpError(400, "since must be a non-negative integer");
  const balls = await Ball.find({ matchId: req.params.id, seq: { $gt: since } }).sort({ seq: 1 }).lean();
  res.json({ balls });
};

export const getMatchDetails = async (req, res) => {
  const match = await Match.findById(req.params.id).lean();
  if (!match) throw new HttpError(404, "Match not found");
  const [scoreboard, balls] = await Promise.all([
    getScoreboard(req.params.id, match.innings, match.nextSeq),
    Ball.find({ matchId: req.params.id, innings: match.innings, seq: { $lte: match.nextSeq } })
      .sort({ seq: -1 }).limit(30).lean()
  ]);
  res.json({ match, scoreboard, lastSeq: match.nextSeq, balls: balls.reverse() });
};

export const createMatchPrediction = async (req, res) => {
  const prediction = await createPrediction(req.params.id, req.user.sub, req.body || {});
  res.status(201).json({ prediction });
};
export const matchLeaderboard = async (req, res) => res.json({ leaderboard: await getLeaderboard(req.params.id) });
export const matchChat = async (req, res) => res.json({ messages: await getChat(req.params.id) });
export const createChatMessage = async (req, res) => {
  const text = (req.body || {}).text ?? (req.body || {}).message;
  res.status(201).json({ message: await postChat(req.params.id, req.user, text, getSocketServer()) });
};
export const askMatchQuestion = async (req, res) => {
  const question = String((req.body || {}).question || "").trim();
  if (!question || question.length > 500) throw new HttpError(400, "Question must be between 1 and 500 characters");
  res.json(await askMatch(req.params.id, question));
};

export const simulateMatch = async (req, res) => {
  const matchId = req.params.id;
  if (!await Match.exists({ _id: matchId })) throw new HttpError(404, "Match not found");
  const requestedCount = (req.body || {}).count === undefined ? 1 : Number(req.body.count);
  if (!Number.isInteger(requestedCount) || requestedCount < 1 || requestedCount > 12) throw new HttpError(400, "count must be an integer from 1 to 12");
  const count = requestedCount;
  const balls = [];
  for (let index = 0; index < count; index += 1) {
    const ball = await recordBall(matchId, generateDelivery(), getSocketServer());
    if (ball) balls.push(ball);
  }
  res.json({ balls });
};

