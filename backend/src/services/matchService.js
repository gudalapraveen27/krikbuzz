import Ball from "../models/Ball.js";
import Match from "../models/Match.js";

export const reconcileMatch = async (matchId) => {
  const match = await Match.findById(matchId).lean();
  if (!match) return;
  const [state] = await Ball.aggregate([
    { $match: { matchId } },
    { $group: {
      _id: null,
      nextSeq: { $max: "$seq" },
      runs: { $sum: { $cond: [{ $eq: ["$innings", match.innings] }, "$totalRuns", 0] } },
      wickets: { $sum: { $cond: [{ $and: [{ $eq: ["$innings", match.innings] }, "$isWicket"] }, 1, 0] } },
      legalBalls: { $sum: { $cond: [{ $and: [{ $eq: ["$innings", match.innings] }, "$isLegal"] }, 1, 0] } }
    } }
  ]);
  await Match.updateOne({ _id: matchId }, { $set: {
    nextSeq: state?.nextSeq || 0,
    runs: state?.runs || 0,
    wickets: state?.wickets || 0,
    legalBalls: state?.legalBalls || 0
  } });
};
