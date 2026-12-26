import { HttpError } from "../utils/HttpError.js";

const attemptsByIp = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 60;

export const authRateLimit = (req, _res, next) => {
  const now = Date.now();
  const key = req.ip || "unknown";
  const attempts = (attemptsByIp.get(key) || []).filter((time) => now - time < WINDOW_MS);
  if (attempts.length >= MAX_ATTEMPTS) return next(new HttpError(429, "Too many authentication attempts. Try again later."));
  attempts.push(now);
  attemptsByIp.set(key, attempts);
  if (attemptsByIp.size > 1000) {
    for (const [ip, times] of attemptsByIp) {
      if (!times.some((time) => now - time < WINDOW_MS)) attemptsByIp.delete(ip);
    }
  }
  next();
};
