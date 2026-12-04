import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * The current time from an open time server, so the sign does not depend on the clock of the
 * player behind the display. If the time server cannot be reached, this answers with this
 * server's own system time and says so. The screen falls back to its own clock if this route fails.
 *
 * The time server is asked at most once a minute (and after a failure, not again for 15 seconds);
 * between times the answer is this server's clock corrected by the last difference measured. So
 * however often this route is called, the time server sees very little traffic.
 *
 * TIME_API_URL: any endpoint that returns JSON with utc_time, datetime or dateTime (ISO 8601 with
 * a zone), or unixtime (seconds). Default: timeapi.io.
 */
const TIME_API = process.env.TIME_API_URL ?? "https://timeapi.io/api/v1/time/current/utc";
const FRESH_MS = 60_000;
const RETRY_MS = 15_000;

interface Measured {
  /** time server minus this server's clock, in milliseconds; 0 when the time server could not be used */
  offset: number;
  source: string;
  until: number;
}
const g = globalThis as unknown as { __signTime?: { last?: Measured; pending?: Promise<Measured> } };
const cache = (g.__signTime ??= {});

const parse = (j: Record<string, unknown>): number | null => {
  if (typeof j.unixtime === "number") return j.unixtime * 1000;
  for (const key of ["utc_time", "utc_datetime", "datetime", "dateTime"]) {
    const v = j[key];
    if (typeof v !== "string") continue;
    // a value with no zone is taken as UTC
    const ms = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v}Z`);
    if (!Number.isNaN(ms)) return ms;
  }
  return null;
};

const measure = async (): Promise<Measured> => {
  const system = (): Measured => ({ offset: 0, source: "system", until: Date.now() + RETRY_MS });
  try {
    const asked = Date.now();
    const res = await fetch(TIME_API, { cache: "no-store", signal: AbortSignal.timeout(4000), headers: { Accept: "application/json" } });
    if (!res.ok) return system();
    const remote = parse((await res.json()) as Record<string, unknown>);
    if (remote === null) return system();
    const answered = Date.now();
    // allow for half the round trip; ignore an answer that is wildly off (more than a day), which means a bad parse
    const offset = Math.round(remote + (answered - asked) / 2 - answered);
    if (Math.abs(offset) > 24 * 60 * 60 * 1000) return system();
    return { offset, source: new URL(TIME_API).hostname, until: answered + FRESH_MS };
  } catch {
    return system();
  }
};

export const GET = async () => {
  if (!cache.last || cache.last.until < Date.now()) {
    // callers that arrive together share one request to the time server
    cache.pending ??= measure().finally(() => {
      cache.pending = undefined;
    });
    cache.last = await cache.pending;
  }
  return NextResponse.json({ now: Date.now() + cache.last.offset, source: cache.last.source }, { headers: { "Cache-Control": "no-store" } });
};
