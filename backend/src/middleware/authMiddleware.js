import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { HttpError } from "../utils/HttpError.js";

export const requireAuth = (req, _res, next) => {
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return next(new HttpError(401, "Authentication required"));
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { next(new HttpError(401, "Invalid or expired token")); }
};

export const requireAdmin = async (req, _res, next) => {
  try {
    const user = await User.findById(req.user?.sub).select("role").lean();
    if (user?.role === "admin") return next();
    return next(new HttpError(403, "Admin access required"));
  } catch (error) {
    return next(error);
  }
};
