"use client";
/**
 * A phone's connection to the Third Wave relay, as a player.
 * Auth: send system.auth within five seconds of the socket opening, with codec "json"
 * (without it the relay switches to msgpack). Inputs go out as controller.input.
 * The relay rate-limits players at about 30 messages a second, so aim updates are throttled.
 */
import { envelope, parsePlayerMessage, type PlayerEvent } from "./protocol";

const MAX_HZ = 25;

export class PlayerClient {
  private ws: WebSocket | null = null;
  private lastSend = 0;
  private pending: { action: string; value: unknown } | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  playerId: string | null = null;

  constructor(
    private readonly relayWs: string,
    private readonly joinCode: string,
    private readonly name: string,
    private readonly onEvent: (e: PlayerEvent) => void,
  ) {}

  connect() {
    const ws = new WebSocket(`${this.relayWs}/connect`);
    this.ws = ws;
    ws.onopen = () => {
      ws.send(
        envelope("system.auth", {
          joinCode: this.joinCode,
          playerName: this.name,
          codec: "json",
          deviceId: deviceId(),
          platform: "web",
        }),
      );
    };
    ws.onmessage = (m) => {
      for (const ev of parsePlayerMessage(String(m.data))) {
        if (ev.kind === "ping") {
          ws.send(envelope("system.pong", { echoTs: ev.echoTs }));
          continue;
        }
        if (ev.kind === "authOk") this.playerId = ev.playerId;
        this.onEvent(ev);
      }
    };
    ws.onclose = (e) => {
      if (this.ws === ws) this.onEvent({ kind: "closed", reason: e.reason || `closed (${e.code})` });
    };
  }

  close() {
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  get open() {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /** Send now: discrete actions such as select, back and calibration samples. */
  send(action: string, value: unknown = {}) {
    if (!this.open) return;
    this.ws!.send(envelope("controller.input", { action, value }));
    this.lastSend = performance.now();
  }

  /** Send at most MAX_HZ times a second, keeping only the latest value (aim and move). */
  stream(action: string, value: unknown) {
    const gap = 1000 / MAX_HZ;
    const now = performance.now();
    if (now - this.lastSend >= gap && !this.pending) {
      this.send(action, value);
      return;
    }
    if (this.pending && this.pending.action === "move" && action === "move") {
      const a = this.pending.value as { dx: number; dy: number };
      const b = value as { dx: number; dy: number };
      this.pending = { action, value: { dx: a.dx + b.dx, dy: a.dy + b.dy } };
    } else {
      this.pending = { action, value };
    }
    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        const p = this.pending;
        this.pending = null;
        if (p) this.send(p.action, p.value);
      }, Math.max(0, gap - (now - this.lastSend)));
    }
  }
}

// crypto.randomUUID needs a secure context; plain-HTTP testing on a LAN does not have one
const randomId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto && window.isSecureContext
    ? crypto.randomUUID()
    : `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function deviceId(): string {
  try {
    let id = localStorage.getItem("dme-board-device");
    if (!id) {
      id = randomId();
      localStorage.setItem("dme-board-device", id);
    }
    return id;
  } catch {
    return randomId();
  }
}
