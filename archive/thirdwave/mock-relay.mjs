// Mock Third Wave relay for development and tests. It speaks only the subset the board
// uses, with the same shapes as the real relay (apps/relay-server):
//   REST  GET /api/dev-token, GET|POST /api/shows, GET /api/shows/:id,
//         POST /api/shows/:id/transition, GET /api/shows/:id/monitor-token, GET /health
//   WS    /plugin?showId&token&batch   the board (plugin)
//         /connect                     phones (players): system.auth with joinCode
// Plugin input arrives as batch frames [1, ts, [[playerId, {type, data}]...]].
// Not a security boundary: tokens are not checked beyond being present.
//
//   node scripts/mock-relay.mjs            listens on 8600 (MOCK_RELAY_PORT to change)
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { WebSocketServer } from "ws";

const port = Number(process.env.MOCK_RELAY_PORT ?? 8600);
const shows = new Map(); // id -> {id, code, state, plugins:Set, players:Map}
const rid = (p) => p + randomBytes(5).toString("hex");
const env = (type, data) => JSON.stringify({ v: 1, id: "msg_" + randomBytes(6).toString("base64url").slice(0, 8), type, data, ts: Date.now() });

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(body));
};
const info = (s) => ({ id: s.id, code: s.code, state: s.state, players: s.players.size });

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const parts = url.pathname.split("/").filter(Boolean); // api shows :id action
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const data = body ? JSON.parse(body) : {};
    if (url.pathname === "/health") return json(res, 200, { ok: true, mock: true });
    if (url.pathname === "/api/dev-token") return json(res, 200, { token: "mock-admin-token" });
    if (parts[0] !== "api" || parts[1] !== "shows") return json(res, 404, { ok: false });
    const id = parts[2];
    const action = parts[3];
    if (!id && req.method === "GET") return json(res, 200, { ok: true, data: { shows: [...shows.values()].map(info), total: shows.size } });
    if (!id && req.method === "POST") {
      const code = String(data.code ?? randomBytes(3).toString("hex")).toUpperCase();
      if (!/^[A-Z0-9]{4,6}$/.test(code)) return json(res, 400, { ok: false, error: "invalid_code" });
      if ([...shows.values()].some((s) => s.code === code && s.state !== "closed")) return json(res, 409, { ok: false, error: "code_conflict" });
      const s = { id: rid("show_"), code, state: "created", plugins: new Set(), players: new Map() };
      shows.set(s.id, s);
      return json(res, 201, { ok: true, data: info(s) });
    }
    const s = shows.get(id);
    if (!s) return json(res, 404, { ok: false, error: "not_found" });
    if (!action && req.method === "GET") return json(res, 200, { ok: true, data: info(s) });
    if (action === "transition") {
      s.state = data.to ?? s.state;
      return json(res, 200, { ok: true, data: info(s) });
    }
    if (action === "monitor-token") return json(res, 200, { token: "mock-monitor-" + s.id });
    return json(res, 404, { ok: false });
  });
});

const wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (url.pathname === "/plugin") {
    const s = shows.get(url.searchParams.get("showId") ?? "");
    if (!s || !url.searchParams.get("token")) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => {
      s.plugins.add(ws);
      ws.send(env("system.auth_ok", { showId: s.id, pluginId: rid("plg_") }));
      for (const p of s.players.values()) ws.send(env("system.player_joined", { playerId: p.id, displayName: p.name, roomId: "main" }));
      ws.on("message", (raw) => {
        let m;
        try {
          m = JSON.parse(String(raw));
        } catch {
          return;
        }
        const d = m.data ?? {};
        if (m.type === "plugin.unicast") s.players.get(d.target)?.ws.send(env("plugin.unicast", d));
        else if (m.type === "plugin.broadcast") for (const p of s.players.values()) p.ws.send(env("plugin.broadcast", d));
        else if (m.type === "plugin.multicast") for (const t of d.targets ?? []) s.players.get(t)?.ws.send(env("plugin.multicast", d));
      });
      ws.on("close", () => s.plugins.delete(ws));
    });
    return;
  }
  if (url.pathname === "/connect") {
    wss.handleUpgrade(req, socket, head, (ws) => {
      let player = null;
      let show = null;
      const authTimer = setTimeout(() => !player && ws.close(4001, "auth timeout"), 5000);
      ws.on("message", (raw) => {
        let m;
        try {
          m = JSON.parse(String(raw));
        } catch {
          return;
        }
        const d = m.data ?? {};
        if (!player) {
          if (m.type !== "system.auth") return ws.close(4001, "auth required");
          const code = String(d.joinCode ?? "").toUpperCase();
          show = [...shows.values()].find((s) => s.code === code && s.state === "active");
          if (!show) {
            ws.send(env("system.error", { message: "No active show for that code" }));
            return ws.close(4004, "unknown code");
          }
          clearTimeout(authTimer);
          player = { id: rid("p_"), name: String(d.playerName ?? "Guest").slice(0, 40), ws };
          show.players.set(player.id, player);
          ws.send(env("system.auth_ok", { playerId: player.id, showId: show.id, roomId: "main", clientConfig: { inputBatch: { frameHz: 30 }, heartbeatInterval: 15000 } }));
          for (const p of show.plugins) p.send(env("system.player_joined", { playerId: player.id, displayName: player.name, roomId: "main" }));
          return;
        }
        if (m.type === "controller.input" || m.type === "controller.input_batch") {
          const frame = JSON.stringify([1, Date.now(), [[player.id, { type: m.type, data: d }]]]);
          for (const p of show.plugins) p.send(frame);
        }
      });
      ws.on("close", () => {
        clearTimeout(authTimer);
        if (player && show) {
          show.players.delete(player.id);
          for (const p of show.plugins) p.send(env("system.player_left", { playerId: player.id }));
        }
      });
    });
    return;
  }
  socket.destroy();
});

server.listen(port, () => console.log(`> Mock Third Wave relay on http://localhost:${port}`));
