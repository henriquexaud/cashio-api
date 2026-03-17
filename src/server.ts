import Fastify from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import { tick, tickSingle, TOTAL_PAIRS } from "./quote-engine.js";
import type { WebSocket } from "ws";

const PORT = Number(process.env.PORT) || 3001;
const BASE_INTERVAL = 1000;

interface ClientState {
  ws: WebSocket;
  focusedPair: string | null;
  fastInterval: ReturnType<typeof setInterval> | null;
}

async function bootstrap() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });
  await app.register(websocket);

  app.get("/api/quotes", async () => {
    return tick();
  });

  app.get("/api/health", async () => ({ status: "ok" }));

  const clients = new Map<WebSocket, ClientState>();

  function clearFocus(state: ClientState) {
    if (state.fastInterval) {
      clearInterval(state.fastInterval);
      state.fastInterval = null;
    }
    state.focusedPair = null;
  }

  app.get("/ws", { websocket: true }, (socket) => {
    const state: ClientState = { ws: socket, focusedPair: null, fastInterval: null };
    clients.set(socket, state);
    socket.send(JSON.stringify({ type: "snapshot", data: tick() }));

    socket.on("message", (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg.type === "focus" && typeof msg.pair === "string") {
          clearFocus(state);
          state.focusedPair = msg.pair;
          const fastMs = Math.round(BASE_INTERVAL / TOTAL_PAIRS);
          state.fastInterval = setInterval(() => {
            const q = tickSingle(state.focusedPair!);
            if (q && socket.readyState === 1) {
              socket.send(JSON.stringify({ type: "tick", data: [q] }));
            }
          }, fastMs);
        } else if (msg.type === "unfocus") {
          clearFocus(state);
          socket.send(JSON.stringify({ type: "snapshot", data: tick() }));
        }
      } catch {}
    });

    socket.on("close", () => {
      clearFocus(state);
      clients.delete(socket);
    });
  });

  setInterval(() => {
    if (clients.size === 0) return;
    const payload = JSON.stringify({ type: "tick", data: tick() });
    for (const [ws, state] of clients) {
      if (state.focusedPair) continue;
      if (ws.readyState === 1) ws.send(payload);
    }
  }, BASE_INTERVAL);

  await app.listen({ port: PORT, host: "0.0.0.0" });
  console.log(`API running on http://localhost:${PORT}`);
}

bootstrap();
