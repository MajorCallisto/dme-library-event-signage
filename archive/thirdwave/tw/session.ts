import "server-only";
/**
 * Make sure the board's show exists on the Third Wave relay, is active and uses the
 * fixed join code, then return what the board needs to connect as its plugin.
 * Steps follow the platform's bring-up script: admin token, find or create the show
 * (alwaysOn, so the relay does not collect it while the board reconnects), move it to
 * active, then fetch a show-scoped monitor token.
 */
import { JOIN_CODE } from "./messages";

const RELAY_HTTP = (process.env.TW_RELAY_URL ?? "http://localhost:8600").replace(/\/$/, "");

interface ShowInfo {
  id: string;
  code: string;
  state: string;
}

async function api<T>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  const res = await fetch(`${RELAY_HTTP}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 200)}`), { status: res.status });
  return (text ? JSON.parse(text) : null) as T;
}

async function adminToken(): Promise<string> {
  if (process.env.TW_ADMIN_TOKEN) return process.env.TW_ADMIN_TOKEN;
  const out = await api<{ token?: string }>("GET", "/api/dev-token");
  if (!out?.token) throw new Error("No admin token: set TW_ADMIN_TOKEN, or run the relay in development mode for /api/dev-token");
  return out.token;
}

let cached: { showId: string; at: number } | null = null;

export async function ensureBoardShow(): Promise<{ showId: string; monitorToken: string; joinCode: string }> {
  const token = await adminToken();
  let show: ShowInfo | undefined;

  if (cached) {
    try {
      const out = await api<{ data?: ShowInfo }>("GET", `/api/shows/${cached.showId}`, token);
      show = out?.data;
    } catch {
      cached = null;
    }
  }
  if (!show || show.state === "closed") {
    const list = await api<{ data?: { shows: ShowInfo[] } }>("GET", "/api/shows", token);
    show = list?.data?.shows.find((s) => s.code?.toUpperCase() === JOIN_CODE && s.state !== "closed");
  }
  if (!show) {
    const created = await api<{ data: ShowInfo }>("POST", "/api/shows", token, { code: JOIN_CODE, alwaysOn: true });
    show = created.data;
  }
  if (show.state !== "active") {
    await api("POST", `/api/shows/${show.id}/transition`, token, { to: "active" });
  }
  const mt = await api<{ token: string }>("GET", `/api/shows/${show.id}/monitor-token`, token);
  cached = { showId: show.id, at: Date.now() };
  return { showId: show.id, monitorToken: mt.token, joinCode: JOIN_CODE };
}
