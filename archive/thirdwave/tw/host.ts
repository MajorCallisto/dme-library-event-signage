"use client";
/**
 * The board's connection to the Third Wave relay, as a plugin (the "game host").
 * Adapted from the Third Wave controller web demo's RelayClient: reconnects with backoff,
 * and asks the server for a fresh session before each attempt so a dead show is recreated.
 */
import { envelope, parseHostMessage, type HostEvent } from "./protocol";

export interface HostSession {
  relayWs: string;
  showId: string;
  monitorToken: string;
  joinCode: string;
}

export type HostStatus = "connecting" | "live" | "reconnecting" | "offline";

export class HostClient {
  private ws: WebSocket | null = null;
  private attempt = 0;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly getSession: () => Promise<HostSession>,
    private readonly onEvent: (e: HostEvent) => void,
    private readonly onStatus: (s: HostStatus, detail?: string) => void,
  ) {}

  start() {
    this.stopped = false;
    void this.connect();
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }

  /** Send an event to one phone. */
  unicast(target: string, event: string, payload: Record<string, unknown>) {
    this.send("plugin.unicast", { target, event, payload });
  }

  broadcast(event: string, payload: Record<string, unknown>) {
    this.send("plugin.broadcast", { event, payload });
  }

  private send(type: string, data: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(envelope(type, data));
  }

  private async connect() {
    this.onStatus(this.attempt === 0 ? "connecting" : "reconnecting");
    let s: HostSession;
    try {
      s = await this.getSession();
    } catch (e) {
      this.onStatus("offline", e instanceof Error ? e.message : String(e));
      this.retry();
      return;
    }
    if (this.stopped) return;
    const q = new URLSearchParams({ showId: s.showId, token: s.monitorToken, batch: "30" });
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${s.relayWs}/plugin?${q}`);
    } catch {
      this.retry();
      return;
    }
    this.ws = ws;
    ws.onmessage = (m) => {
      this.attempt = 0;
      for (const ev of parseHostMessage(String(m.data))) {
        if (ev.kind === "ping") {
          ws.send(envelope("system.pong", { echoTs: ev.echoTs }));
          continue;
        }
        if (ev.kind === "authOk") this.onStatus("live");
        this.onEvent(ev);
      }
    };
    ws.onopen = () => this.onStatus("live");
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.retry();
    };
    ws.onerror = () => {
      /* onclose follows and owns the retry */
    };
  }

  private retry() {
    if (this.stopped) return;
    this.onStatus("reconnecting");
    this.timer = setTimeout(() => void this.connect(), Math.min(1000 * 2 ** this.attempt, 15000));
    this.attempt += 1;
  }
}
