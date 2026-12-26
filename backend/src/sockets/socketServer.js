import { EventEmitter } from "node:events";
import { WebSocketServer, WebSocket } from "ws";
import Ball from "../models/Ball.js";

const matches = new Map();
let hub;

const getMatchClients = (matchId) => {
  if (!matches.has(matchId)) {
    const events = new EventEmitter();
    events.setMaxListeners(0);
    matches.set(matchId, { clients: new Set(), events });
  }
  return matches.get(matchId);
};

const send = (socket, payload) => {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
};

export const publishBall = (_hub, ball) => {
  const room = matches.get(ball.matchId);
  if (!room) return;
  room.events.emit("ball", ball);
};

export const publishChat = (_hub, matchId, message) => {
  const room = matches.get(matchId);
  if (!room) return;
  for (const socket of room.clients) send(socket, { type: "chat-message", ...message });
};

export const publishMatchState = (_hub, matchId, state) => {
  const room = matches.get(matchId);
  if (!room) return;
  for (const socket of room.clients) send(socket, { type: "match-state", ...state });
};

export const publishCommentary = (_hub, matchId, seq, commentary) => {
  const room = matches.get(matchId);
  if (!room) return;
  for (const socket of room.clients) send(socket, { type: "commentary", seq, commentary });
};

export const publishInningsSummary = (_hub, matchId, inningsSummary) => {
  const room = matches.get(matchId);
  if (!room) return;
  for (const socket of room.clients) send(socket, { type: "innings-summary", inningsSummary });
};

export const initializeSocket = (httpServer) => {
  const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const allowedOrigins = process.env.CLIENT_ORIGIN?.split(",").map((origin) => origin.trim());

  httpServer.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url, "http://localhost");
    if (url.pathname !== "/ws") return socket.destroy();
    const origin = request.headers.origin;
    if (origin && allowedOrigins?.length && !allowedOrigins.includes(origin)) return socket.destroy();
    webSocketServer.handleUpgrade(request, socket, head, (client) => {
      webSocketServer.emit("connection", client, request, url);
    });
  });

  webSocketServer.on("connection", (socket, _request, url) => {
    const matchId = url.searchParams.get("matchId") || "demo";
    const requestedSeq = Number(url.searchParams.get("since") || 0);
    const since = Number.isSafeInteger(requestedSeq) && requestedSeq >= 0 ? requestedSeq : 0;
    const room = getMatchClients(matchId);
    let replaying = true;
    let lastSeq = since;
    const pending = [];
    const onLiveBall = (ball) => {
      if (ball.seq <= since) return;
      if (replaying) pending.push(ball);
      else if (ball.seq > lastSeq) {
        send(socket, { type: "ball", ...ball });
        lastSeq = ball.seq;
      }
    };
    room.clients.add(socket);
    room.events.on("ball", onLiveBall);

    void (async () => {
      try {
        const history = await Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean();
        for (const ball of history) {
          if (ball.seq > lastSeq) {
            send(socket, { type: "ball", ...ball });
            lastSeq = ball.seq;
          }
        }
        pending.sort((a, b) => a.seq - b.seq);
        for (const ball of pending) {
          if (ball.seq > lastSeq) {
            send(socket, { type: "ball", ...ball });
            lastSeq = ball.seq;
          }
        }
        replaying = false;
        send(socket, { type: "replay-complete", lastSeq });
      } catch (error) {
        console.error("Replay failed:", error.message);
        send(socket, { type: "replay-error", message: "Unable to recover missed deliveries" });
        room.events.off("ball", onLiveBall);
      }
    })();

    socket.on("close", () => {
      room.events.off("ball", onLiveBall);
      room.clients.delete(socket);
      if (!room.clients.size) matches.delete(matchId);
    });
    socket.on("error", (error) => console.error("WebSocket error:", error.message));
  });

  hub = {
    close: () => {
      for (const room of matches.values()) for (const client of room.clients) client.close(1001, "server shutting down");
      webSocketServer.close();
    }
  };
  return hub;
};

export const getSocketServer = () => hub;
