import { NextResponse } from "next/server";
import { createHmac, createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getEvents } from "@/lib/events";
import { STORE_TOKEN, store } from "@/lib/store";
import { notEnded, torontoIso } from "@/lib/format";
import { motionSetting, numberSetting, themeSetting, touchSetting } from "@/lib/settings";
import { FILTERS, JOIN_CODE, type ControlState } from "@/lib/control";
import type { EventFilter } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Phone control over plain HTTP, so the prototype is an ordinary Next.js app with no socket server
 * and runs the same way on a hosting platform, a small PC or a Raspberry Pi.
 *
 *   GET   the sign asks what the phones want shown. It asks every second while a phone is
 *         connected and every few seconds otherwise.
 *   POST  a phone joins with the code on the sign, then polls, sets the filter and the featured
 *         event, and leaves. On a touchscreen (TOUCH=1) the sign itself also posts "touch" when a
 *         learner taps one of its rows, so the tap takes the same path as a pick from a phone and
 *         every phone sees it.
 *
 * Nothing that identifies a person is kept: a phone is a random id with a last-seen time, gone
 * 12 seconds after it stops asking. The join code is printed on a public sign, so it is a doorway
 * and not a lock; all a phone can do is choose which public event the sign features.
 *
 * Joining issues a signed pass. Every later request must carry it, so phones cannot be invented
 * without joining, and joins are limited per address and capped in total.
 */
const KEY = `sign:${JOIN_CODE}`;
const GUEST_TTL_MS = 12_000;
const PASS_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_GUESTS = 60;
const MAX_BODY = 600;
const JOIN_LIMIT = 20; // joins per address per minute
const SET_LIMIT = 40; // changes per address per ten seconds

/**
 * Which build answered; a sign that sees it change reloads itself. On Vercel, the deployment (or its commit).
 * Anywhere else, the id Next.js writes into the build output once per `next build` (BUILD_ID in the output
 * folder), so it is the same for every route and across restarts, and changes only with a new build. It is
 * read here, on the server, and never fixed into the browser code, so nothing can disagree with it. Empty if
 * it cannot be found (for example under `next dev`), and the sign then never reloads for a new build.
 */
const readBuildId = () => {
  const hosted = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA;
  if (hosted) return hosted;
  try {
    return readFileSync(join(process.cwd(), process.env.NEXT_DIST_DIR || ".next", "BUILD_ID"), "utf8").trim();
  } catch {
    return "";
  }
};
const BUILD = readBuildId();

// The key that signs passes. CONTROL_SECRET if set; otherwise the store's token, which every
// instance of a deployment already shares; otherwise a random key for this process. With the
// in-memory store that is enough: a restart clears the phones anyway, and they join again.
const g = globalThis as unknown as { __signSecret?: string };
const SECRET =
  process.env.CONTROL_SECRET || STORE_TOKEN || (g.__signSecret ??= randomBytes(32).toString("hex"));

const signature = (id: string, issued: string) => createHmac("sha256", SECRET).update(`${KEY}|${id}|${issued}`).digest("base64url").slice(0, 32);

const issuePass = (now: number) => {
  const id = randomUUID();
  const issued = now.toString(36);
  return { id, pass: `${id}.${issued}.${signature(id, issued)}` };
};

/** The guest id inside a pass, or null if the pass was not issued here or is too old. */
const readPass = (pass: unknown, now: number): string | null => {
  if (typeof pass !== "string" || pass.length > 120) return null;
  const [id, issued, sig, extra] = pass.split(".");
  if (!id || !issued || !sig || extra !== undefined || !/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-z]{1,12}$/.test(issued)) return null;
  const expected = Buffer.from(signature(id, issued));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const age = now - parseInt(issued, 36);
  return age >= -60_000 && age < PASS_TTL_MS ? id : null;
};

const idleMs = () => numberSetting(process.env.IDLE_SECONDS, 30, 5, 600) * 1000;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Turn the stored hash into what the sign and the phones act on, and list phones that have gone quiet. */
const view = (hash: Record<string, string>, now: number): { state: ControlState; stale: string[] } => {
  let guests = 0;
  const stale: string[] = [];
  for (const [field, seen] of Object.entries(hash)) {
    if (!field.startsWith("g:")) continue;
    if (now - Number(seen) < GUEST_TTL_MS) guests++;
    else stale.push(field);
  }
  // Driven while the last change is recent and either a phone is still connected or that change was a tap on the
  // sign itself ("local" is the time of the last tap, equal to "touched" while no phone has acted since). So a tap
  // holds the event for IDLE_SECONDS like a phone pick, and a phone's filter does not outlive the phones.
  const recent = now - Number(hash.touched ?? 0) < idleMs();
  const driven = recent && (guests > 0 || (!!hash.local && hash.local === hash.touched));
  const filter = FILTERS.includes(hash.filter as EventFilter) ? (hash.filter as EventFilter) : "all";
  const state: ControlState = {
    driven,
    filter: driven ? filter : "all",
    focusId: driven && hash.focusId ? hash.focusId : null,
    guests,
    now,
    build: BUILD,
    // read on every request, so a restart with another THEME or MOTION reaches a sign that is already showing
    theme: themeSetting(),
    motion: motionSetting(),
    touch: touchSetting(),
  };
  return { state, stale };
};

export const GET = async () => {
  try {
    const now = Date.now();
    const { state, stale } = view(await store.read(KEY), now);
    // tidy away phones that left without saying so
    if (stale.length) await store.write(KEY, {}, stale);
    return json(state);
  } catch {
    return json({ error: "The screen did not answer. Try again in a moment." }, 503);
  }
};

/**
 * A short tag for the caller's address, used only to count requests; the store discards it within two minutes.
 *
 * Which header holds the real address depends on what sits in front of the app, so only the right one is read:
 *   On Vercel         x-vercel-forwarded-for, then x-real-ip. Vercel sets both itself, so a caller cannot choose them.
 *   Behind a proxy    the header named in CLIENT_ADDRESS_HEADER (for example x-real-ip), which the proxy must
 *                     overwrite on every request.
 *   Otherwise         x-real-ip, then x-forwarded-for. With no proxy, Next.js fills in x-forwarded-for from the
 *                     connection, but only when the caller sent none, so a caller who sets the header can dodge
 *                     the per-address limits. The signed pass and the cap on phones still apply.
 * x-vercel-forwarded-for is not read anywhere else: off Vercel nothing sets it, so any caller could.
 */
const ADDRESS_HEADERS = process.env.VERCEL
  ? ["x-vercel-forwarded-for", "x-real-ip"]
  : process.env.CLIENT_ADDRESS_HEADER?.trim()
    ? [process.env.CLIENT_ADDRESS_HEADER.trim().toLowerCase()]
    : ["x-real-ip", "x-forwarded-for"];

const caller = (req: Request) => {
  const found = ADDRESS_HEADERS.map((name) => req.headers.get(name)).find(Boolean) ?? "";
  const ip = found.split(",")[0].trim() || "local";
  return createHash("sha256").update(`${SECRET}|${ip}`).digest("hex").slice(0, 16);
};

/** A browser on another site says so in Origin; requests with no Origin (not from a page) are let through. */
const sameOrigin = (req: Request) => {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
};

export const POST = async (req: Request) => {
  if (!sameOrigin(req)) return json({ error: "Bad request." }, 403);
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "Bad request." }, 415);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return json({ error: "Request too large." }, 413);

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: "Request too large." }, 413);
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  const { action, code } = body;
  if (typeof code !== "string" || code.trim().toUpperCase() !== JOIN_CODE) return json({ error: "That code does not match the screen." }, 403);

  try {
    const now = Date.now();
    const stamp = String(now);

    if (action === "touch") {
      // A tap on the sign's own screen. Only on a touchscreen sign (TOUCH=1); otherwise nothing on the sign can send
      // it and it is refused. It needs no pass (the sign never joins) but the same code, same-site check, body
      // limit, change rate limit and event check as a pick from a phone.
      if (!touchSetting()) return json({ error: "Bad request." }, 403);
      if ((await store.hit(`rl:set:${caller(req)}:${Math.floor(now / 10_000)}`, 10)) > SET_LIMIT) return json({ error: "Too many requests. Try again in a moment." }, 429);
      const { focusId } = body;
      if (typeof focusId !== "string" || focusId.length > 40) return json({ error: "Bad request." }, 400);
      const nowLocal = torontoIso(now);
      if (!(await getEvents()).events.some((e) => e.id === focusId && notEnded(e, nowLocal))) return json({ error: "That event is no longer listed." }, 404);
      // the filter in force stays (the tapped row is one the sign is showing under it); none once nobody is driving
      const { state: before } = view(await store.read(KEY), now);
      const { hash } = await store.write(KEY, { filter: before.driven ? before.filter : "all", focusId, touched: stamp, local: stamp });
      return json(view(hash, now).state);
    }

    if (action === "join") {
      if ((await store.hit(`rl:join:${caller(req)}:${Math.floor(now / 60_000)}`, 60)) > JOIN_LIMIT) return json({ error: "Too many requests. Try again in a minute." }, 429);
      const before = view(await store.read(KEY), now);
      if (before.state.guests >= MAX_GUESTS) return json({ error: "The screen is busy. Try again in a moment." }, 429);
      const { id, pass } = issuePass(now);
      const { hash } = await store.write(KEY, { [`g:${id}`]: stamp }, before.stale);
      return json({ guestId: pass, label: `Guest ${id.slice(0, 4).toUpperCase()}`, ...view(hash, now).state });
    }

    const id = readPass(body.guestId, now);
    if (!id) return json({ error: "Join again to continue." }, 401);
    const field = `g:${id}`;

    if (action === "poll") {
      const { hash, added } = await store.write(KEY, { [field]: stamp });
      const { state } = view(hash, now);
      // a phone coming back after it was dropped counts as a new arrival, and the cap applies to it too
      if (added > 0 && state.guests > MAX_GUESTS) {
        await store.write(KEY, {}, [field]);
        return json({ error: "The screen is busy. Try again in a moment." }, 429);
      }
      return json(state);
    }

    if (action === "leave") {
      await store.write(KEY, {}, [field]);
      return json({ ok: true });
    }

    if (action !== "set") return json({ error: "Bad request." }, 400);
    if ((await store.hit(`rl:set:${caller(req)}:${Math.floor(now / 10_000)}`, 10)) > SET_LIMIT) return json({ error: "Too many requests. Try again in a moment." }, 429);

    // the filter and the featured event, which must be one the sign can actually show: listed and not yet ended
    // (an event in progress may be picked; one that has ended may not)
    const { filter, focusId } = body;
    if (typeof filter !== "string" || !FILTERS.includes(filter as EventFilter)) return json({ error: "Bad request." }, 400);
    if (focusId !== null && typeof focusId !== "string") return json({ error: "Bad request." }, 400);
    if (typeof focusId === "string") {
      const nowLocal = torontoIso(now);
      if (!(await getEvents()).events.some((e) => e.id === focusId && notEnded(e, nowLocal))) return json({ error: "That event is no longer listed." }, 404);
    }
    const { hash } = await store.write(KEY, { [field]: stamp, filter, focusId: focusId ?? "", touched: stamp });
    return json(view(hash, now).state);
  } catch {
    return json({ error: "The screen did not answer. Try again in a moment." }, 503);
  }
};
