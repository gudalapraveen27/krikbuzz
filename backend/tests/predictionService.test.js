import test from "node:test";
import assert from "node:assert/strict";
import Match from "../src/models/Match.js";
import Ball from "../src/models/Ball.js";
import Prediction from "../src/models/Prediction.js";
import User from "../src/models/User.js";
import { createPrediction, settlePredictions } from "../src/services/predictionService.js";

test("predictions are accepted at an over start and locked after its first legal ball", async () => {
  const originalMatchFind = Match.findById;
  const originalCreate = Prediction.create;
  try {
    Match.findById = async () => ({ legalBalls: 6, innings: 1 });
    Prediction.create = async (value) => value;
    const result = await createPrediction("demo", "user-id", { innings: 1, over: 2, bucket: "6-10" });
    assert.equal(result.over, 2);
    assert.equal(result.bucket, "6-10");
    Match.findById = async () => ({ legalBalls: 7, innings: 1 });
    await assert.rejects(createPrediction("demo", "user-id", { innings: 1, over: 2, bucket: "6-10" }), { status: 409 });
  } finally {
    Match.findById = originalMatchFind;
    Prediction.create = originalCreate;
  }
});

test("over settlement awards exact and adjacent prediction points", async () => {
  const originals = { findBalls: Ball.find, findPredictions: Prediction.find, updatePrediction: Prediction.updateOne, updateUser: User.updateOne };
  const awarded = [];
  const records = [
    { _id: "prediction-1", bucket: "0-5", userId: "exact", pointsAwarded: 0 },
    { _id: "prediction-2", bucket: "6-10", userId: "near", pointsAwarded: 0 },
    { _id: "prediction-3", bucket: "11+", userId: "miss", pointsAwarded: 0 }
  ];
  try {
    Ball.find = () => ({ lean: async () => [{ totalRuns: 1 }, { totalRuns: 2 }] });
    Prediction.find = async () => records;
    Prediction.updateOne = async (filter, update) => {
      const record = records.find((item) => item._id === filter._id);
      if (!record || record.pointsAwarded !== filter.pointsAwarded) return { modifiedCount: 0 };
      record.pointsAwarded = update.$set.pointsAwarded;
      return { modifiedCount: 1 };
    };
    User.updateOne = async (filter, update) => awarded.push({ userId: filter._id, points: update.$inc.points });
    await settlePredictions("demo", { isLegal: true, ballInOver: 6, innings: 1, over: 1 });
    assert.deepEqual(awarded, [{ userId: "exact", points: 10 }, { userId: "near", points: 3 }]);
    assert.equal(records[2].pointsAwarded, 0);
  } finally {
    Ball.find = originals.findBalls;
    Prediction.find = originals.findPredictions;
    Prediction.updateOne = originals.updatePrediction;
    User.updateOne = originals.updateUser;
  }
});
