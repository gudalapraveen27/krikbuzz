import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";
import User from "../models/User.js";
import { HttpError } from "../utils/HttpError.js";

export const createPrediction = async (matchId, userId, { innings: requestedInnings, over: requestedOver, bucket }) => {
  const match = await Match.findById(matchId);
  if (!match) throw new HttpError(404, "Match not found");
  const innings = Number(requestedInnings);
  const over = Number(requestedOver);
  if (!["0-5", "6-10", "11+"].includes(bucket)) throw new HttpError(400, "Bucket must be 0-5, 6-10, or 11+");
  const activeOver = Math.floor(match.legalBalls / 6) + 1;
  if (match.legalBalls % 6 !== 0 || innings !== match.innings || over !== activeOver) throw new HttpError(409, "Predictions lock when the over starts");
  try { return await Prediction.create({ matchId, userId, innings, over, bucket }); }
  catch (error) {
    if (error.code === 11000) throw new HttpError(409, "You already predicted this over");
    throw error;
  }
};

export const settlePredictions = async (matchId, ball, inningsEnded = false) => {
  if ((!ball.isLegal || ball.ballInOver !== 6) && !inningsEnded) return;
  const balls = await Ball.find({ matchId, innings: ball.innings, over: ball.over }).lean();
  const total = balls.reduce((sum, item) => sum + item.totalRuns, 0);
  const predictions = await Prediction.find({ matchId, innings: ball.innings, over: ball.over, pointsAwarded: 0 });
  for (const prediction of predictions) {
    const actualBucket = total <= 5 ? "0-5" : total <= 10 ? "6-10" : "11+";
    const buckets = ["0-5", "6-10", "11+"];
    const distance = Math.abs(buckets.indexOf(prediction.bucket) - buckets.indexOf(actualBucket));
    const points = distance === 0 ? 10 : distance === 1 ? 3 : 0;
    const claimed = await Prediction.updateOne(
      { _id: prediction._id, pointsAwarded: 0 },
      { $set: { pointsAwarded: points } }
    );
    if (points && claimed.modifiedCount === 1) {
      await User.updateOne({ _id: prediction.userId }, { $inc: { points } });
    }
  }
};

export const getLeaderboard = async (matchId) => {
  const rows = await Prediction.aggregate([
    { $match: { matchId } }, { $group: { _id: "$userId", points: { $sum: "$pointsAwarded" } } },
    { $sort: { points: -1 } }, { $limit: 50 }, { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
    { $unwind: "$user" }, { $project: { _id: 0, userId: "$_id", username: "$user.username", points: 1 } }
  ]);
  return rows;
};
