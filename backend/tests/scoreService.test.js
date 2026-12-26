import test from "node:test";
import assert from "node:assert/strict";
import Ball from "../src/models/Ball.js";
import { getScoreboard } from "../src/services/scoreService.js";

const withBalls = async (balls, run) => {
  const originalFind = Ball.find;
  Ball.find = () => ({ sort: () => ({ lean: async () => balls }) });
  try { await run(); } finally { Ball.find = originalFind; }
};

test("scoreboard adds extras but counts only legal balls for overs and run rate", async () => {
  const balls = [
    { totalRuns: 1, isWicket: false, isLegal: true },
    { totalRuns: 1, isWicket: false, isLegal: false },
    { totalRuns: 4, isWicket: false, isLegal: true },
    { totalRuns: 0, isWicket: true, isLegal: true },
    { totalRuns: 2, isWicket: false, isLegal: true },
    { totalRuns: 0, isWicket: false, isLegal: true },
    { totalRuns: 6, isWicket: false, isLegal: true }
  ];
  await withBalls(balls, async () => {
    assert.deepEqual(await getScoreboard("test"), { runs: 14, wickets: 1, overs: "1.0", runRate: 14, legalBalls: 6 });
  });
});

test("scoreboard returns a zeroed innings when there are no balls", async () => {
  await withBalls([], async () => {
    assert.deepEqual(await getScoreboard("empty"), { runs: 0, wickets: 0, overs: "0.0", runRate: 0 });
  });
});
