
import Ball from "../models/Ball.js";

export const getScoreboard = async (matchId, innings, throughSeq) => {
  const query = { matchId };
  if (innings !== undefined) query.innings = innings;
  if (throughSeq !== undefined) query.seq = { $lte: throughSeq };
  const balls = await Ball.find(query)
    .sort({ seq: 1 })
    .lean();

  if (!balls.length) {
    return {
      runs: 0,
      wickets: 0,
      overs: "0.0",
      runRate: 0
    };
  }

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    runs += ball.totalRuns;

    if (ball.isWicket) {
      wickets++;
    }

    if (ball.isLegal) {
      legalBalls++;
    }
  }

  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

  const runRate = legalBalls === 0
    ? 0
    : Number((runs / (legalBalls / 6)).toFixed(2));

  return {
    runs,
    wickets,
    overs,
    runRate,
    legalBalls
  };
};
