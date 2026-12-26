import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { publishBall, publishMatchState, publishInningsSummary } from "../sockets/socketServer.js";
import { settlePredictions } from "./predictionService.js";
import { generateBallCommentary, generateInningsSummary } from "./aiService.js";

const randomInt = (max) => Math.floor(Math.random() * max);

export const generateDelivery = () => {
  const roll = Math.random();
  if (roll < 0.04) return { batsmanRuns: 0, extras: 1, extraType: "wide", isLegal: false, isWicket: false };
  if (roll < 0.07) return { batsmanRuns: randomInt(2), extras: 1, extraType: "no-ball", isLegal: false, isWicket: false };
  if (roll < 0.13) return { batsmanRuns: 0, extras: 0, isLegal: true, isWicket: true, dismissalType: "bowled" };
  const runs = [0, 0, 1, 1, 2, 3, 4, 6];
  return { batsmanRuns: runs[randomInt(runs.length)], extras: 0, isLegal: true, isWicket: false };
};

const recordBallLocked = async (matchId, delivery, io) => {
  const match = await Match.findById(matchId);
  if (!match || match.status !== "live") return null;
  const ball = await Ball.create({
    matchId, seq: match.nextSeq + 1, innings: match.innings,
    over: Math.floor(match.legalBalls / 6) + 1, ballInOver: (match.legalBalls % 6) + 1,
    batsman: delivery.batsman || `Batter ${(match.nextSeq % 11) + 1}`,
    ...delivery, totalRuns: delivery.batsmanRuns + delivery.extras
  });
  const updated = await Match.findOneAndUpdate({ _id: matchId, __v: match.__v }, {
    $inc: { nextSeq: 1, runs: ball.totalRuns, wickets: ball.isWicket ? 1 : 0, legalBalls: ball.isLegal ? 1 : 0, __v: 1 }
  }, { returnDocument: "after" });
  if (!updated) {
    await Ball.deleteOne({ _id: ball._id });
    throw new Error("Concurrent scoring update; retry delivery");
  }
  let nextInnings = null;
  const inningsEnded = updated.wickets >= 10 || updated.legalBalls >= 120;
  if (inningsEnded) {
    const endedInnings = updated.innings;
    void generateInningsSummary(matchId, updated.innings)
      .then(async (summary) => {
        await Match.updateOne({ _id: matchId }, { $set: { inningsSummary: summary } });
        publishInningsSummary(io, matchId, summary);
      })
      .catch((error) => console.error("Innings summary failed:", error.message));
    const innings = endedInnings === 1 ? 2 : 1;
    nextInnings = await Match.findOneAndUpdate({ _id: matchId, __v: updated.__v }, {
      $set: {
        innings, runs: 0, wickets: 0, legalBalls: 0, status: "live",
        battingTeam: updated.bowlingTeam, bowlingTeam: updated.battingTeam
      },
      $inc: { __v: 1 }
    }, { returnDocument: "after" });
    if (!nextInnings) throw new Error("Could not advance to the next demo innings");
  }
  publishBall(io, { type: "ball", ...ball.toObject() });
  if (nextInnings) publishMatchState(io, matchId, nextInnings.toObject());
  void settlePredictions(matchId, ball, inningsEnded).catch((error) => console.error("Prediction settlement failed:", error.message));
  void generateBallCommentary(matchId, ball, io).catch((error) => console.error("AI commentary failed:", error.message));
  return ball;
};

const matchQueues = new Map();
export const recordBall = (matchId, delivery = generateDelivery(), io) => {
  const previous = matchQueues.get(matchId) || Promise.resolve();
  const pending = previous.catch(() => {}).then(() => recordBallLocked(matchId, delivery, io));
  matchQueues.set(matchId, pending);
  const clearQueue = () => { if (matchQueues.get(matchId) === pending) matchQueues.delete(matchId); };
  pending.then(clearQueue, clearQueue);
  return pending;
};

export const simulateBall = (io) => recordBall("demo", generateDelivery(), io);

export const startSimulator = (io) => {
  let stopped = false;
  const run = async () => {
    if (stopped) return;
    try { await simulateBall(io); }
    catch (error) { console.error("Simulator error:", error.message); }
    if (!stopped) setTimeout(run, Number(process.env.SIMULATOR_INTERVAL_MS) || 2500);
  };
  setTimeout(run, Number(process.env.SIMULATOR_INTERVAL_MS) || 2500);
  return () => { stopped = true; };
};
