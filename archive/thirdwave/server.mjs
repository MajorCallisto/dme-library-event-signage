// Custom server: Next.js plus a WebSocket proxy so the board and the phones reach the
// Third Wave relay on the same origin, at /relay/plugin and /relay/connect.
//
// Why: phones need HTTPS for motion sensors, and an HTTPS page cannot open a plain ws://
// socket to another port. Proxying keeps one origin and one certificate (or one tunnel).
//
//   TW_RELAY_URL   relay base, default http://localhost:8600 (the mock relay or the real one)
//   PORT           default 3000
//   HTTPS_KEY / HTTPS_CERT   optional PEM files; serve HTTPS directly for LAN phone testing
import { createServer as createHttp } from "node:http";
import { createServer as createHttps } from "node:https";
import { readFileSync } from "node:fs";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";

if (process.argv.includes("--prod")) process.env.NODE_ENV = "production";
const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3200);
const relay = (process.env.TW_RELAY_URL ?? "http://localhost:8600").replace(/\/$/, "").replace(/^http/, "ws");

const app = next({ dev });
const handle = app.getRequestHandler();
await app.prepare();
const nextUpgrade = app.getUpgradeHandler();

const tls =
  process.env.HTTPS_KEY && process.env.HTTPS_CERT
    ? { key: readFileSync(process.env.HTTPS_KEY), cert: readFileSync(process.env.HTTPS_CERT) }
    : null;
const server = tls ? createHttps(tls, (req, res) => handle(req, res)) : createHttp((req, res) => handle(req, res));

const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (!url.pathname.startsWith("/relay/")) return nextUpgrade(req, socket, head);
  const upstreamUrl = relay + url.pathname.replace(/^\/relay/, "") + url.search;
  wss.handleUpgrade(req, socket, head, (client) => {
    const upstream = new WebSocket(upstreamUrl);
    const queue = [];
    upstream.on("open", () => {
      for (const m of queue.splice(0)) upstream.send(m.data, { binary: m.binary });
    });
    client.on("message", (data, binary) => {
      if (upstream.readyState === WebSocket.OPEN) upstream.send(data, { binary });
      else queue.push({ data, binary });
    });
    upstream.on("message", (data, binary) => client.readyState === WebSocket.OPEN && client.send(data, { binary }));
    const closeBoth = (code, reason) => {
      const c = typeof code === "number" && code >= 1000 && code < 5000 && code !== 1005 && code !== 1006 ? code : 1011;
      if (client.readyState <= 1) client.close(c, reason?.toString().slice(0, 120));
      if (upstream.readyState <= 1) upstream.close();
    };
    upstream.on("close", closeBoth);
    upstream.on("error", () => closeBoth(1011, "relay unavailable"));
    client.on("close", () => upstream.readyState <= 1 && upstream.close());
    client.on("error", () => upstream.readyState <= 1 && upstream.close());
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`> Board ready on ${tls ? "https" : "http"}://localhost:${port} (relay proxy -> ${relay})`);
});
