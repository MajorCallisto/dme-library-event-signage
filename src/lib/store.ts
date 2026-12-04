import "server-only";

/**
 * The small shared store behind phone control: one hash holding what the phones asked for and
 * who is connected, plus short-lived counters for rate limiting.
 *
 * The code does not assume a particular host. There are three cases:
 *
 *   redis    A Redis store reached over its REST interface (Upstash's, set by KV_REST_API_URL and
 *            KV_REST_API_TOKEN, or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN). Needed
 *            wherever the app runs as more than one instance, because instances do not share memory.
 *   memory   The state is kept in this process's memory. Right for local development and for one
 *            long-running server, such as a small PC or a Raspberry Pi behind the display. It is
 *            lost when the process restarts, which only means phones join again.
 *   missing  Refuses to work, so the sign offers the events calendar instead of phones. Used where memory would be
 *            wrong: per-instance memory makes phone control appear and disappear at random.
 *
 * CONTROL_STORE picks the case by hand: "memory" or "redis". Left unset, the store is redis when
 * its settings are present; otherwise missing on a host known to run short-lived instances
 * (see SERVERLESS below); otherwise memory.
 */
export interface Store {
  kind: "redis" | "memory" | "missing";
  /** the whole hash */
  read(key: string): Promise<Record<string, string>>;
  /** set and delete fields; returns the whole hash afterwards and how many of the set fields were new */
  write(key: string, set: Record<string, string>, del?: string[]): Promise<{ hash: Record<string, string>; added: number }>;
  /** count one hit in a window of this many seconds; returns the count so far */
  hit(key: string, windowSeconds: number): Promise<number>;
}

/**
 * A store setting by its plain names, or failing that by a name that ends in one of them after a prefix
 * (Vercel's Upstash integration can add a custom prefix, such as MY_PROJECT_KV_REST_API_URL). The read-only
 * token (…_KV_REST_API_READ_ONLY_TOKEN) does not end in a plain name, so it is never picked up.
 */
const storeSetting = (...names: string[]) =>
  names.map((n) => process.env[n]).find(Boolean) ||
  Object.entries(process.env).find(([k, v]) => v && names.some((n) => k.endsWith(`_${n}`)))?.[1] ||
  "";

const URL_ = storeSetting("KV_REST_API_URL", "UPSTASH_REDIS_REST_URL");
/** the store's token; also signs phone passes when CONTROL_SECRET is unset (src/app/api/control/route.ts) */
export const STORE_TOKEN = storeSetting("KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN");
const TOKEN = STORE_TOKEN;
const KEY_TTL = 24 * 60 * 60; // an unused sign's state clears itself after a day
const MODE_SET = (process.env.CONTROL_STORE ?? "").trim().toLowerCase();
// any other value is a mistake: say so once in the server log and choose the store as if it were unset
const MODE = MODE_SET === "memory" || MODE_SET === "redis" ? MODE_SET : "";
if (MODE_SET && !MODE) console.warn(`CONTROL_STORE="${MODE_SET}" is not "memory" or "redis", so it is ignored.`);
// Hosts that set these run the app as short-lived instances with separate memory. Vercel and Netlify
// name themselves; AWS Lambda, which several hosts are built on, sets its function name. A host that
// runs several instances and sets none of these needs CONTROL_STORE=redis (or the store settings).
const SERVERLESS = Boolean(process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

type Command = (string | number)[];

const pipeline = async (commands: Command[]): Promise<unknown[]> => {
  const res = await fetch(`${URL_.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  if (!Array.isArray(out) || out.length !== commands.length || out.some((r) => r.error)) throw new Error("store command failed");
  return out.map((r) => r.result);
};

/** HGETALL answers with a flat list: field, value, field, value. */
const toHash = (flat: unknown): Record<string, string> => {
  const list = Array.isArray(flat) ? (flat as string[]) : [];
  const hash: Record<string, string> = {};
  for (let i = 0; i + 1 < list.length; i += 2) hash[list[i]] = String(list[i + 1]);
  return hash;
};

const redis: Store = {
  kind: "redis",
  read: async (key) => toHash((await pipeline([["HGETALL", key]]))[0]),
  write: async (key, set, del = []) => {
    const commands: Command[] = [];
    const fields = Object.entries(set).flat();
    // HSET answers with the number of fields that did not exist before
    if (fields.length) commands.push(["HSET", key, ...fields], ["EXPIRE", key, KEY_TTL]);
    if (del.length) commands.push(["HDEL", key, ...del]);
    commands.push(["HGETALL", key]);
    const out = await pipeline(commands);
    return { hash: toHash(out[out.length - 1]), added: fields.length ? Number(out[0]) || 0 : 0 };
  },
  hit: async (key, windowSeconds) => {
    const out = await pipeline([
      ["INCR", key],
      ["EXPIRE", key, windowSeconds * 2],
    ]);
    return Number(out[0]);
  },
};

// kept on globalThis so every route and every hot reload in development sees the same state
const g = globalThis as unknown as { __signStore?: { hashes: Map<string, Record<string, string>>; hits: Map<string, { n: number; until: number }> } };
const mem = (g.__signStore ??= { hashes: new Map(), hits: new Map() });

// A sign's server can run for weeks, so nothing here may grow without limit. The hash is one small
// record per sign. The counters get a new key for every caller in every time window, so expired
// ones are cleared once a minute (and at once if many build up), not only when the map is large.
const SWEEP_MS = 60_000;
let sweptAt = 0;

const memory: Store = {
  kind: "memory",
  read: async (key) => ({ ...(mem.hashes.get(key) ?? {}) }),
  write: async (key, set, del = []) => {
    const before = mem.hashes.get(key) ?? {};
    const added = Object.keys(set).filter((field) => !(field in before)).length;
    const hash = { ...before, ...set };
    for (const field of del) delete hash[field];
    mem.hashes.set(key, hash);
    return { hash: { ...hash }, added };
  },
  hit: async (key, windowSeconds) => {
    const now = Date.now();
    if (mem.hits.size > 5000 || now - sweptAt > SWEEP_MS) {
      sweptAt = now;
      for (const [k, v] of mem.hits) if (v.until < now) mem.hits.delete(k);
    }
    const entry = mem.hits.get(key);
    if (!entry || entry.until < now) {
      mem.hits.set(key, { n: 1, until: now + windowSeconds * 2000 });
      return 1;
    }
    return ++entry.n;
  },
};

const refuse = async (): Promise<never> => {
  throw new Error("No store is configured. Add the Redis store settings, or set CONTROL_STORE=memory on a single long-running server (see docs/05-deployment-and-operations.md, Settings).");
};
const missing: Store = { kind: "missing", read: refuse, write: refuse, hit: refuse };

const configured = Boolean(URL_ && TOKEN);

export const store: Store =
  MODE === "memory" ? memory : configured ? redis : MODE === "redis" || SERVERLESS ? missing : memory;
