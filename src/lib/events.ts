import "server-only";
import type { EventsData, LibraryEvent } from "./types";
import sample from "@/data/sample-events.json";
import { notEnded, torontoIso } from "./format";
import { CALENDAR_IDS, LIBCAL_BASE, eventsRefreshSeconds } from "./settings";

/**
 * Upcoming events from LibCal. The list endpoint is the one the public LibCal calendar page
 * uses; it needs no key. If it fails, a bundled snapshot is shown and flagged.
 * LIBCAL_BASE and LIBCAL_CALENDAR_IDS (comma-separated calendar ids; 8236 is "TMU Libraries Workshops")
 * are read in settings.ts.
 * EVENTS_REFRESH_SECONDS: how long a fetched list is kept before LibCal is asked again (see settings.ts).
 */
const RETRY_MS = 30_000; // after a failed fetch, LibCal is asked again this soon, whatever the refresh setting

interface Raw {
  id: string | number;
  title: string;
  startdt: string;
  enddt: string;
  url: string;
  location?: string | null;
  online_event?: string | boolean | null;
  registration_enabled?: string | boolean | null;
  seats?: string | number | null;
  seatsleft?: string | number | null;
  shortdesc?: string | null;
  presenter?: string | null;
  calendar?: string | null;
  featured_image?: string | null;
  featured_image_alt_text?: string | null;
  categories_arr?: { name: string }[] | string | null;
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&rsquo;|&#8217;/g, "’")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

const truthy = (v: unknown) => v === true || v === "True" || v === "true" || v === 1 || v === "1";
const num = (v: unknown) => (v === undefined || v === null || v === "" ? null : Number(v));

const toEvent = (x: Raw): LibraryEvent | null => {
  const start = x.startdt?.replace(" ", "T");
  // the address becomes a link and a QR code, so it must be a real https address
  if (!start || typeof x.url !== "string" || !/^https:\/\//.test(x.url)) return null;
  const online = truthy(x.online_event);
  return {
    id: String(x.id),
    title: decode(x.title),
    start,
    end: x.enddt?.replace(" ", "T") ?? start,
    location: decode(x.location ?? "") || (online ? "Online" : "TMU Libraries"),
    online,
    registration: truthy(x.registration_enabled),
    seats: num(x.seats),
    seatsLeft: num(x.seatsleft),
    presenter: decode(x.presenter ?? ""),
    description: decode(x.shortdesc ?? ""),
    categories: Array.isArray(x.categories_arr) ? x.categories_arr.map((c) => c.name.trim()) : [],
    calendar: x.calendar ?? "",
    image: x.featured_image && /^https:\/\//.test(x.featured_image) ? x.featured_image : null,
    imageAlt: decode(x.featured_image_alt_text ?? ""),
    url: x.url,
  };
};

const fetchCalendar = async (id: string): Promise<Raw[]> => {
  const res = await fetch(
    `${LIBCAL_BASE}/ajax/calendar/list?c=${encodeURIComponent(id)}&date=0000-00-00&perpage=100&page=1&audience=&cats=&camps=&inc=0`,
    {
      next: { revalidate: eventsRefreshSeconds() },
      headers: { Accept: "application/json", "User-Agent": "TMU-Library-Events-Signage/0.1" },
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) throw new Error(`LibCal ${res.status}`);
  return ((await res.json()) as { results: Raw[] }).results;
};

// Pages and routes that are rendered on every request skip the framework's fetch cache, so the answer is also
// remembered here for EVENTS_REFRESH_SECONDS. Without this, every sign load and every phone pick would call LibCal.
const g = globalThis as unknown as { __signEvents?: { data?: EventsData; until: number; pending?: Promise<EventsData> } };
const memo = (g.__signEvents ??= { until: 0 });

export const getEvents = async (): Promise<EventsData> => {
  if (memo.data && memo.until > Date.now()) return memo.data;
  memo.pending ??= load().finally(() => {
    memo.pending = undefined;
  });
  const data = await memo.pending;
  memo.data = data;
  // a failed fetch (the sample) is retried after 30 seconds, not after the full refresh interval
  memo.until = Date.now() + (data.sample ? RETRY_MS : eventsRefreshSeconds() * 1000);
  return data;
};

const load = async (): Promise<EventsData> => {
  let raw: Raw[];
  let isSample = false;
  try {
    raw = (await Promise.all(CALENDAR_IDS.map(fetchCalendar))).flat();
  } catch {
    raw = (sample as { results: Raw[] }).results;
    isSample = true;
  }
  // LibCal's times are Toronto local time with no zone, so compare them as text against Toronto's "now".
  // (Reading them with new Date() would use the server's zone, and a host on UTC would drop events hours early.)
  // The rule is the one the sign and the phone apply on their own clock: listed until the event ends.
  const nowLocal = torontoIso(Date.now());
  const events = raw
    .map(toEvent)
    .filter((e): e is LibraryEvent => !!e)
    .filter((e) => isSample || notEnded(e, nowLocal))
    .sort((a, b) => a.start.localeCompare(b.start));
  return { fetchedAt: new Date().toISOString(), events, sample: isSample };
};
