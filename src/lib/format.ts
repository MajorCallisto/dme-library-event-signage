import type { EventFilter, LibraryEvent } from "./types";

export const TZ = "America/Toronto";

/** "2026-12-04T15:00:00" (already Toronto time) into display parts. */
export const eventParts = (iso: string) => {
  const [date, time = "00:00"] = iso.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const noon = new Date(Date.UTC(y, m - 1, d, 12));
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return {
    weekday: noon.toLocaleDateString("en-CA", { weekday: "long", timeZone: "UTC" }),
    weekdayShort: noon.toLocaleDateString("en-CA", { weekday: "short", timeZone: "UTC" }).replace(".", ""),
    month: noon.toLocaleDateString("en-CA", { month: "long", timeZone: "UTC" }),
    monthShort: noon.toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" }).replace(".", ""),
    day: d,
    clock: `${h12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${hh < 12 ? "a.m." : "p.m."}`,
  };
};

/** A moment as Toronto local time in the same form LibCal uses, "2026-12-04T15:00:00", so the two compare as text. */
export const torontoIso = (ms: number) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
};

/**
 * The list rule everywhere (sign, phone page, control route): an event stays listed until it ends, so one that
 * has started and not yet ended is still shown, with a "Happening now" badge. `nowLocal` comes from torontoIso.
 * An event with no end time from LibCal ends when it starts.
 */
export const notEnded = (e: LibraryEvent, nowLocal: string) => e.end > nowLocal;

/** Started and not yet ended: the "Happening now" badge. */
export const inProgress = (e: LibraryEvent, nowLocal: string) => e.start <= nowLocal && nowLocal < e.end;

export const timeRange = (e: LibraryEvent) => `${eventParts(e.start).clock} to ${eventParts(e.end).clock}`;

export const seatsText = (e: LibraryEvent) => {
  if (!e.registration) return "Drop in, no sign-up needed";
  if (e.seatsLeft === null) return "Sign-up required";
  if (e.seatsLeft <= 0) return "Full";
  return `${e.seatsLeft} ${e.seatsLeft === 1 ? "seat" : "seats"} left`;
};

/**
 * Where LibCal's event page keeps its registration section: the "Registration is required ... Begin Registration"
 * block (id="event-pre-registration" in the page LibCal serves, observed December 2026). A link with this fragment
 * opens the event page scrolled straight to it. If LibCal renames the block the link still opens the event page,
 * at the top. See docs/decisions/2026-12-04-touch-and-direct-sign-up.md.
 */
export const LIBCAL_REGISTRATION_ANCHOR = "event-pre-registration";

/**
 * The address that takes a learner straight to signing up: the event page at its registration section when the
 * event takes registration, otherwise the event page itself. Registration still happens entirely on LibCal.
 */
export const signUpUrl = (e: LibraryEvent) => (e.registration ? `${e.url}#${LIBCAL_REGISTRATION_ANCHOR}` : e.url);

/** The sign-up address without the scheme, short enough to read and type. */
export const shortUrl = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

export const applyFilter = (events: LibraryEvent[], filter: EventFilter) =>
  filter === "all" ? events : events.filter((e) => (filter === "online" ? e.online : !e.online));

export const FILTER_LABEL: Record<EventFilter, string> = { all: "All events", in_person: "In person", online: "Online" };

export const nowParts = (now: Date) => ({
  date: new Intl.DateTimeFormat("en-CA", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" }).format(now),
  time: new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(now),
});
