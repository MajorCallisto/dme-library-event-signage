/**
 * Third Wave relay wire protocol: JSON envelopes and plugin batch frames.
 * Adapted from the Third Wave controller web demo (protocol.ts). Kept local on purpose:
 * the platform's @tw/* packages are private and Node-oriented, and the browser needs
 * only this small subset.
 *
 * Envelope: { v: 1, id: "msg_XXXXXXXX", type, data, ts }
 * Plugin batch frame: [version, ts, [[playerId, payload], ...]]
 */

export interface Envelope {
  v: number;
  id: string;
  type: string;
  from?: string;
  data: Record<string, unknown>;
  ts?: number;
}

const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function msgId(): string {
  let id = "msg_";
  for (let i = 0; i < 8; i++) id += ID_CHARS[Math.floor(Math.random() * ID_CHARS.length)];
  return id;
}

export const envelope = (type: string, data: Record<string, unknown>): string =>
  JSON.stringify({ v: 1, id: msgId(), type, data, ts: Date.now() });

/** Events the display host receives from the relay. */
export type HostEvent =
  | { kind: "authOk"; showId: string | null }
  | { kind: "ping"; echoTs: number }
  | { kind: "playerJoined"; playerId: string; displayName: string }
  | { kind: "playerLeft"; playerId: string }
  | { kind: "input"; playerId: string; action: string; value: unknown }
  | { kind: "error"; message: string }
  | { kind: "other"; type: string };

function inputFromPayload(playerId: string, payload: Record<string, unknown>): HostEvent {
  const d = (payload["data"] ?? payload) as Record<string, unknown>;
  const action = (d["inputId"] as string) ?? (d["action"] as string) ?? (payload["type"] as string) ?? "unknown";
  return { kind: "input", playerId, action, value: d["value"] };
}

export function parseHostMessage(raw: string): HostEvent[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (Array.isArray(parsed)) {
    const entries = parsed[2];
    if (!Array.isArray(entries)) return [];
    const out: HostEvent[] = [];
    for (const entry of entries) {
      if (!Array.isArray(entry) || typeof entry[0] !== "string") continue;
      const p = (entry[1] ?? {}) as Record<string, unknown>;
      // a batch entry may itself carry a list of inputs (controller.input_batch)
      const inner = (p["data"] as Record<string, unknown> | undefined)?.["inputs"];
      if (Array.isArray(inner)) for (const i of inner) out.push(inputFromPayload(entry[0], { data: i }));
      else out.push(inputFromPayload(entry[0], p));
    }
    return out;
  }
  if (typeof parsed !== "object" || parsed === null || !("type" in parsed)) return [];
  const env = parsed as Envelope;
  const d = env.data ?? {};
  switch (env.type) {
    case "system.ping":
      return [{ kind: "ping", echoTs: env.ts ?? Date.now() }];
    case "system.auth_ok":
      return [{ kind: "authOk", showId: (d["showId"] as string) ?? null }];
    case "system.player_joined":
      return typeof d["playerId"] === "string"
        ? [{ kind: "playerJoined", playerId: d["playerId"], displayName: (d["displayName"] as string) ?? d["playerId"] }]
        : [];
    case "system.player_left":
      return typeof d["playerId"] === "string" ? [{ kind: "playerLeft", playerId: d["playerId"] }] : [];
    case "system.error":
      return [{ kind: "error", message: (d["message"] as string) ?? JSON.stringify(d) }];
    default:
      if (env.type === "controller.input") return [inputFromPayload(env.from ?? "unknown", env as unknown as Record<string, unknown>)];
      return [{ kind: "other", type: env.type }];
  }
}

/** Events a phone (player) receives. */
export type PlayerEvent =
  | { kind: "authOk"; playerId: string; heartbeatMs: number | null }
  | { kind: "ping"; echoTs: number }
  | { kind: "message"; event: string; payload: Record<string, unknown> }
  | { kind: "error"; message: string }
  | { kind: "closed"; reason: string };

export function parsePlayerMessage(raw: string): PlayerEvent[] {
  let env: Envelope;
  try {
    env = JSON.parse(raw) as Envelope;
  } catch {
    return [];
  }
  if (!env || typeof env !== "object" || !env.type) return [];
  const d = env.data ?? {};
  switch (env.type) {
    case "system.auth_ok": {
      const cc = d["clientConfig"] as { heartbeatInterval?: number } | undefined;
      return [{ kind: "authOk", playerId: String(d["playerId"]), heartbeatMs: cc?.heartbeatInterval ?? null }];
    }
    case "system.ping":
      return [{ kind: "ping", echoTs: env.ts ?? Date.now() }];
    case "system.error":
    case "system.auth_error":
      return [{ kind: "error", message: (d["message"] as string) ?? (d["error"] as string) ?? env.type }];
    case "plugin.unicast":
    case "plugin.broadcast":
    case "plugin.multicast":
      return typeof d["event"] === "string"
        ? [{ kind: "message", event: d["event"], payload: (d["payload"] as Record<string, unknown>) ?? {} }]
        : [];
    default:
      return [];
  }
}
