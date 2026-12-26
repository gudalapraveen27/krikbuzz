# Krikbuzz Live

A small full stack cricket match centre with persisted ball events, replayable WebSocket updates, predictions, fan chat and an optional Gemini assistant.

## Requirements

- Node.js 20 or newer
- MongoDB local or Atlas
- Optional Gemini API key for AI answers, chat moderation and ball commentary

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` and a long random `JWT_SECRET`. Add `GEMINI_API_KEY` to enable Gemini.
2. Start the backend: `cd backend`, `npm install`, `npm run dev`.
3. In another terminal, start the frontend: `cd frontend`, `npm install`, `npm run dev`.
4. Open the Vite URL (normally `http://localhost:5173`). The backend defaults to `http://localhost:5000` and the WebSocket endpoint is `/ws`.

The backend creates a live `demo` match on startup. Its simulator appends a delivery every 2.5 seconds by default and rotates innings so the demo stays live. Set `SIMULATOR_INTERVAL_MS` to change the interval.

## Admin account

Signup normally, set `ADMIN_EMAIL` to that account’s email in `backend/.env`, and restart the backend. Startup promotes that matching account to `admin`. Signup never accepts a role from the request body. Only admins can call `POST /api/admin/matches/:id/simulate`.

## API overview

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Health status |
| `POST /api/auth/signup` (`name`, `email`, `password`), `/api/auth/login` | Public | Create a fan or receive a JWT |
| `GET /api/matches`, `/api/matches/:id` | Public | Match list and scoreboard |
| `GET /api/matches/:id/balls?since=<seq>` | Public | Ordered persisted balls after a sequence |
| `POST /api/matches/:id/predictions` (`innings`, `over`, `bucket`) | JWT | Predict `0-5`, `6-10`, or `11+` runs |
| `GET /api/matches/:id/leaderboard` | Public | Prediction points for this match |
| `GET /api/matches/:id/chat` | Public | Recent match chat |
| `POST /api/matches/:id/chat` (`text`) | JWT | Send a moderated chat message |
| `POST /api/matches/:id/ask` | JWT | Ask about stored match data |
| `POST /api/matches/:id/simulate` | Admin JWT | Record 1–12 simulated balls |

Clients connect with a native WebSocket to `/ws?matchId=demo&since=<last-seq>`. Every delivery is a JSON message with `type: "ball"` and an increasing integer `seq`. Reconnecting clients replay persisted missed deliveries before receiving live events. The legacy admin route `/api/admin/matches/:id/simulate` remains available as well.

## Implementation notes

- Ball records are authoritative for the calculated scoreboard. Only legal deliveries advance overs; wides and no-balls still add their extras to total runs.
- Predictions are one per user per innings/over. A completed over awards 10 points for an exact total and 3 points for a total one run away.
- Gemini credentials stay on the backend. AI answers are prompted with stored match data only, and Gemini failures do not block scoring.
- Socket event publication is in-process for the initial deployment. Redis Pub/Sub can distribute events when multiple backend instances are needed.
- The demo simulator and in-memory chat rate limiter are intended for local demonstrations. Production deployment should run a single simulator leader and use a shared rate-limit store across backend instances.

## Scaling the WebSocket hub

The current native WebSocket server is single-process. For two or more instances, publish each persisted ball to Redis Pub/Sub and have every instance fan it out to its local match clients. Keep MongoDB as the replay source because Pub/Sub does not retain missed events. Run the simulator under one elected leader so instances do not compete to write the same match. Move chat/auth throttles to a shared store.

At 100,000 connected fans, the first limits are likely per-connection memory and file descriptors, event-loop time, and outbound bandwidth. Scale horizontally behind a load balancer, monitor per-instance socket counts and send-buffer growth, and bound replay queries. The 50-client test is a correctness/latency smoke test, not evidence of 100,000-client capacity; capacity needs a deployment-shaped load test.
