import ChatMessage from "../models/ChatMessage.js";
import Match from "../models/Match.js";
import { moderateMessage } from "./aiService.js";
import { HttpError } from "../utils/HttpError.js";
import { publishChat } from "../sockets/socketServer.js";

const messageTimes = new Map();
export const getChat = (matchId) => ChatMessage.find({ matchId }).sort({ createdAt: -1 }).limit(100).lean().then((messages) => messages.reverse().map((item) => ({ ...item, text: item.text || item.message })));

export const postChat = async (matchId, user, rawText, io) => {
  const text = String(rawText || "").trim();
  if (!text || text.length > 400) throw new HttpError(400, "Message must be between 1 and 400 characters");
  if (!await Match.exists({ _id: matchId })) throw new HttpError(404, "Match not found");
  const now = Date.now();
  const recent = (messageTimes.get(String(user.sub)) || []).filter((time) => now - time < 10000);
  if (recent.length >= 5) throw new HttpError(429, "You can send up to 5 messages every 10 seconds");
  recent.push(now);
  messageTimes.set(String(user.sub), recent);
  if (messageTimes.size > 1000) {
    for (const [userId, timestamps] of messageTimes) {
      const active = timestamps.filter((time) => now - time < 10000);
      if (active.length) messageTimes.set(userId, active);
      else messageTimes.delete(userId);
    }
  }
  if (!await moderateMessage(text)) throw new HttpError(422, "This message was rejected by chat moderation");
  const saved = await ChatMessage.create({ matchId, userId: user.sub, username: user.name || user.username, text });
  const result = { id: saved._id, matchId, username: saved.username, text: saved.text, createdAt: saved.createdAt };
  publishChat(io, matchId, result);
  return result;
};
