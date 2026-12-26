
import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true
    },

    team1: {
      type: String,
      default: "India"
    },

    team2: {
      type: String,
      default: "Australia"
    },

    status: {
      type: String,
      enum: ["live", "completed"],
      default: "live"
    },

    innings: {
      type: Number,
      default: 1
    },

    runs: {
      type: Number,
      default: 0
    },

    wickets: {
      type: Number,
      default: 0
    },

    legalBalls: {
      type: Number,
      default: 0
    },

    nextSeq: {
      type: Number,
      default: 0
    },
    battingTeam: { type: String, default: "India" },
    bowlingTeam: { type: String, default: "Australia" },
    inningsSummary: { type: String, default: "" }
  },
  { timestamps: true }
);

export default mongoose.model("Match", matchSchema);
