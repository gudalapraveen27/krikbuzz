import mongoose from "mongoose";
const chatMessageSchema = new mongoose.Schema({
  matchId: { type: String, required: true, index: true }, userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  username: { type: String, required: true }, text: { type: String, required: true, maxlength: 400 }
}, { timestamps: true });
chatMessageSchema.index({ matchId: 1, createdAt: -1 });
export default mongoose.model("ChatMessage", chatMessageSchema);
