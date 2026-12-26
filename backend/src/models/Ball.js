
import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true
    },

    seq: {
      type: Number,
      required: true
    },

    innings: {
      type: Number,
      required: true
    },

    over: {
      type: Number,
      required: true
    },

    ballInOver: {
      type: Number,
      required: true
    },

    batsmanRuns: {
      type: Number,
      default: 0
    },
    batsman: { type: String, default: "" },

    extras: {
      type: Number,
      default: 0
    },

    extraType: {
      type: String,
      default: null
    },

    totalRuns: {
      type: Number,
      default: 0
    },

    isLegal: {
      type: Boolean,
      default: true
    },

    isWicket: {
      type: Boolean,
      default: false
    },

    dismissalType: {
      type: String,
      default: null
    },

    commentary: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

// Every match must have unique sequence numbers.
ballSchema.index(
  { matchId: 1, seq: 1 },
  { unique: true }
);
ballSchema.index({ matchId: 1, innings: 1, seq: 1 });
ballSchema.index({ matchId: 1, innings: 1, over: 1 });

export default mongoose.model("Ball", ballSchema);
