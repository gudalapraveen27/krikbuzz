import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { WebSocket } from "ws";
import Ball from "../src/models/Ball.js";
import { initializeSocket, publishBall } from "../src/sockets/socketServer.js";

test("50 websocket clients replay in order and receive live balls under one second", async () => {
  const originalFind = Ball.find;
  Ball.find = () => ({ sort: () => ({ lean: async () => [{ matchId: "socket-test", seq: 2, totalRuns: 4 }] }) });
  const server = http.createServer();
  const hub = initializeSocket(server);
  server.listen(0);
  await once(server, "listening");
  const address = server.address();
  const clients = [];
  const allEvents = [];

  try {
    const replayed = Array.from({ length: 50 }, () => new Promise((resolve, reject) => {
      const client = new WebSocket(`ws://127.0.0.1:${address.port}/ws?matchId=socket-test&since=1`);
      const events = [];
      clients.push(client);
      allEvents.push(events);
      const timeout = setTimeout(() => reject(new Error("Socket replay timed out")), 2000);
      client.on("error", reject);
      client.on("message", (data) => {
        const event = JSON.parse(data.toString());
        events.push(event);
        if (event.type === "replay-complete") { clearTimeout(timeout); resolve(); }
      });
    }));
    await Promise.all(replayed);

    const liveEvents = clients.map((client, index) => new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Live ball delivery timed out")), 1000);
      const listener = (data) => {
        const event = JSON.parse(data.toString());
        if (event.type === "ball" && event.seq === 3) { clearTimeout(timeout); client.off("message", listener); resolve(); }
      };
      client.on("message", listener);
    }));
    const startedAt = Date.now();
    publishBall(hub, { matchId: "socket-test", seq: 3, totalRuns: 1 });
    await Promise.all(liveEvents);
    assert.ok(Date.now() - startedAt < 1000, "live fanout exceeded one second");
    for (const events of allEvents) {
      assert.deepEqual(events.filter((event) => event.type === "ball").map((event) => event.seq), [2, 3]);
      assert.equal(events[0].type, "ball");
    }
  } finally {
    for (const client of clients) client.close();
    await Promise.all(clients.map((client) => once(client, "close").catch(() => {})));
    hub.close();
    await new Promise((resolve) => server.close(resolve));
    Ball.find = originalFind;
  }
});
