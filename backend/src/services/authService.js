import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { HttpError } from "../utils/HttpError.js";

const publicUser = (user) => ({ id: user._id, name: user.name || user.username, username: user.name || user.username, email: user.email, role: user.role === "admin" ? "admin" : "fan", points: user.points });
const issueToken = (user) => {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
  return jwt.sign({ sub: user._id.toString(), role: user.role, username: user.username }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

export const signup = async ({ name, username, email, password } = {}) => {
  const displayName = String(name || username || "").trim();
  if (!displayName || displayName.length < 2 || displayName.length > 24 || typeof email !== "string" || !email.trim() || typeof password !== "string" || password.length < 8) throw new HttpError(400, "Enter a name, email, and password of at least 8 characters");
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw new HttpError(400, "Enter a valid email address");
  if (await User.exists({ email: normalizedEmail })) throw new HttpError(409, "Email is already registered");
  const user = await User.create({ username: displayName, email: normalizedEmail, role: "fan", passwordHash: await bcrypt.hash(password, 12) });
  return { token: issueToken(user), user: publicUser(user) };
};

export const login = async ({ email, password } = {}) => {
  const user = await User.findOne({ email: String(email || "").trim().toLowerCase() }).select("+passwordHash");
  if (!user || !await bcrypt.compare(String(password || ""), user.passwordHash)) throw new HttpError(401, "Email or password is incorrect");
  return { token: issueToken(user), user: publicUser(user) };
};
