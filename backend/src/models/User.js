import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true, minlength: 2, maxlength: 24, unique: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["fan", "admin", "user"], default: "fan" },
  points: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
