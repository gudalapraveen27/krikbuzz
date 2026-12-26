import dotenv from "dotenv";
dotenv.config();

if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET must be configured before the server starts");

import http from "node:http";
import { createApp } from "./app.js";
import connectDB from "./config/db.js";
import Match from "./models/Match.js";
import User from "./models/User.js";
import { initializeSocket } from "./sockets/socketServer.js";
import { startSimulator } from "./services/ballSimulator.js";
import { reconcileMatch } from "./services/matchService.js";

const app = createApp();
const server = http.createServer(app);
const socketHub = initializeSocket(server);

await connectDB();
await Match.findOneAndUpdate({ _id: "demo" }, { $setOnInsert: {
  team1: "India", team2: "Australia", status: "live", innings: 1,
  runs: 0, wickets: 0, legalBalls: 0, nextSeq: 0
} }, { upsert: true, returnDocument: "after" });
await reconcileMatch("demo");
await User.updateMany({ role: "user" }, { $set: { role: "fan" } });
if (process.env.ADMIN_EMAIL) {
  await User.updateOne({ email: process.env.ADMIN_EMAIL.toLowerCase() }, { $set: { role: "admin" } });
}

const port = Number(process.env.PORT) || 5000;
server.listen(port,"0.0.0.0", () => console.log(`Krikbuzz API listening on ${port}`));
const stopSimulator = startSimulator(socketHub);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => { stopSimulator(); socketHub.close(); server.close(() => process.exit(0)); });
}
