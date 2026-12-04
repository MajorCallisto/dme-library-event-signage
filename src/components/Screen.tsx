"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { isMotion, isThemeId } from "tmu-prototype-theme";
import type { EventFilter, EventsData, LibraryEvent } from "@/lib/types";
import { JOIN_CODE, type ControlState } from "@/lib/control";
import { fetchJson, isLoopback, reloadIfServerAnswers } from "@/lib/net";
import { FILTER_LABEL, applyFilter, eventParts, inProgress, notEnded, nowParts, seatsText, shortUrl, timeRange, torontoIso } from "@/lib/format";
import { Qr } from "./Qr";
import { LiveBadge } from "./LiveBadge";
import { Credit } from "./Credit";
import { FOOTER_PANEL, FOOTER_QR, FOOTER_ROW_THEMES, FOOTER_THEMES, FOOTER_TITLE_THEMES } from "./footer";
import { AcidTicker, HEADER_THEMES, LOCKUP_THEMES, LabLockup } from "./chrome";
import { useFitTitle } from "./fit";
import { AcidBolt, AcidFeatured, AcidRow, acidAccent, boltPoints } from "./acid/AcidSign";
import { ThemeBackdrop, hasBackdrop } from "./backdrops/ThemeBackdrop";
import { FpsOverlay } from "./FpsOverlay";
import { LoadingMark } from "./LoadingMark";
import { RowTap, SignUpSheet, SignUpTap } from "./touch";

const LIST_ROWS = 4;
const POLL_ACTIVE_MS = 1000; // how often the sign asks what the phones want while one is connected
const STRETCH_MS = 260; // how long the row band stretches toward the new row before it lets go
const TIME_SYNC_MS = 10 * 60_000;
const FETCH_TIMEOUT_MS = 8000; // an unattended sign must never wait forever on one request
/**
 * The design pixel for a screen of this size, as globals.css works it out (--u): the design canvas of the screen's
 * aspect band, scaled to whichever of its width or height is the tighter fit.
 */
const designUnit = (w: number, h: number, acid: boolean) => {
  const r = w / h;
  const fit = (cw: number, ch: number) => Math.min(w / cw, h / ch);
  if (r >= (acid ? 0.9 : 1.15)) return r < 1.4 ? fit(1600, 1080) : fit(1920, 1080);
  if (!acid && r >= 0.75) return fit(1440, 1720);
  return fit(1080, 1920);
};
const REVEAL_MS = 1500; // the longest the sign stays hidden on first load while its fonts arrive
const RELOAD_GAP_MS = 5 * 60_000;
const RELOAD_RETRY_MS = 30_000; // how long to wait before asking again whether the server is ready for a reload
// after a tap on the sign, a control answer that was already on its way (still saying "not driven") is not allowed
// to start the carousel again before the tap itself has been stored
const TAP_GRACE_MS = 3000;

// when the server was last asked whether it is ready for a reload; module state, so it is gone after the reload
let reloadCheckedAt = 0;

/**
 * Reload to pick up a new deployment. At most once every five minutes, in case the servers behind one
 * address keep reporting different builds, and only when the server answers, so the display is never
 * left on the browser's own error page. The reload keeps the page's address as it is, query included, so a
 * preview opened with ?theme= stays in that theme.
 */
const reloadForNewBuild = async () => {
  if (Date.now() - reloadCheckedAt < RELOAD_RETRY_MS) return;
  try {
    const last = Number(sessionStorage.getItem("reloadedAt") ?? 0);
    if (Date.now() - last < RELOAD_GAP_MS) return;
    reloadCheckedAt = Date.now();
    // noted before reloading, because nothing runs after it; cleared again if the server did not answer
    sessionStorage.setItem("reloadedAt", String(Date.now()));
    if (!(await reloadIfServerAnswers())) sessionStorage.setItem("reloadedAt", String(last));
  } catch {
    // without storage there is no way to stop a reload loop, so stay put
  }
};

interface Box {
  left: number;
  right: number;
  top: number;
  height: number;
}
/** Where the featured card and the selected row sit, and where the line between them runs. */
interface Link {
  card: Box;
  row: Box;
  /** x of the vertical run: in the left margin on a portrait screen, between the columns on a landscape one */
  lineX: number;
  /** x where the line meets the card: its left edge in portrait, its right edge in landscape */
  cardX: number;
  /** the line's thickness and the radius of its elbows, in screen pixels, from the theme */
  thick: number;
  radius: number;
  /** one design pixel, in screen pixels */
  unit: number;
}

/**
 * The editorial themes draw the line as two elbows with rounded corners, a bracket: one from the card to the
 * halfway point of the vertical run, one from there to the row. Each elbow is a box with a border on two sides
 * and the corner between them rounded; the borders are centred on the line's path. The default theme draws
 * three straight bars instead (below), whose square joins this would round off.
 */
const elbow = (x0: number, y0: number, x1: number, y1: number, t: number, r: number) => {
  // (x0, y0): where the horizontal arm ends (the card or the row); x1: the vertical run; y1: the halfway point
  const right = x1 > x0; // the vertical arm is on the box's right side
  const down = y1 > y0; // the horizontal arm is on the box's top side
  const left = right ? x0 : x1 - t / 2;
  const top = down ? y0 - t / 2 : y1;
  const width = Math.abs(x1 - x0) + t / 2;
  const height = Math.abs(y1 - y0) + t / 2;
  const style: CSSProperties = {
    left,
    top,
    width,
    height,
    borderStyle: "solid",
    borderWidth: `${down ? t : 0}px ${right ? t : 0}px ${down ? 0 : t}px ${right ? 0 : t}px`,
  };
  const corner = down ? (right ? "borderTopRightRadius" : "borderTopLeftRadius") : right ? "borderBottomRightRadius" : "borderBottomLeftRadius";
  style[corner] = Math.max(0, Math.min(r, width - t / 2, height - t / 2));
  return style;
};

/** The hour and minute, and the rest ("a.m."), so a theme can set the figures in its display face. */
const splitTime = (time: string) => {
  const cut = time.search(/\s/);
  return cut > 0 ? [time.slice(0, cut), time.slice(cut)] : [time, ""];
};

/**
 * The events sign: a featured event with its sign-up address and QR code, the next four events
 * beside or below it, and a footer that invites people to browse from their phone. It is liquid:
 * every size is in design pixels (see .screen in globals.css), so it fills any display. Portrait
 * 1080 x 1920 is the primary layout; a landscape display gets two columns.
 */
interface ScreenProps {
  initial: EventsData;
  carouselSeconds: number;
  pollIdleSeconds: number;
  /** how often to ask this application for the events list again */
  refreshSeconds: number;
  /** the address learners' phones can open, from PUBLIC_URL (or the older NEXT_PUBLIC_PUBLIC_URL); empty when neither is set */
  publicUrl: string;
  /** the Library's public events calendar, offered in the footer when phones cannot reach this sign (CALENDAR_URL) */
  calendarUrl: string;
  /** the theme the server drew the page in (<html data-theme>); acid-rave has its own featured area and rows */
  initialTheme: string;
  /** show the frame-rate overlay (?debug=fps, only while THEME_PREVIEW=1 or in development) */
  debugFps?: boolean;
  /** TOUCH=1: the display is a touchscreen, so rows can be tapped and the Sign up tile opens a sheet */
  touch?: boolean;
}

export const Screen = ({ initial, carouselSeconds, pollIdleSeconds, refreshSeconds, publicUrl, calendarUrl, initialTheme, debugFps = false, touch: initialTouch = false }: ScreenProps) => {
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<EventFilter>("all");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [guests, setGuests] = useState(0);
  // false once two requests in a row to the control route have failed, so one slow answer does not flip the footer
  const [online, setOnline] = useState(true);
  const misses = useRef(0);
  // where phones are sent: the public address if one is set, otherwise the address this page was opened with
  const [origin, setOrigin] = useState(publicUrl);
  // the time now, in milliseconds, from the time server when it answers and from this device when it does not
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [timeSource, setTimeSource] = useState("device");
  // true while nobody is driving and the sign is cycling through events by itself
  const [auto, setAuto] = useState(true);
  const [link, setLink] = useState<Link | null>(null);
  // the band behind the selected row. It stretches from the old row to the new one, then lets go of the old.
  const [band, setBand] = useState<Box | null>(null);
  // the theme now on <html>; it changes when the server restarts with another THEME (see the control poll)
  const [theme, setTheme] = useState<string>(initialTheme);
  const acid = theme === "acid-rave";
  // TOUCH, from the page and then from each control answer, so a restart that turns it on or off reaches the sign
  const [touch, setTouch] = useState(initialTouch);
  // the event whose sign-up sheet is open (touchscreen only)
  const [sheet, setSheet] = useState<LibraryEvent | null>(null);
  const tappedAt = useRef(0);

  const mainRef = useRef<HTMLElement>(null);
  const bandAt = useRef<Box | null>(null);
  const driven = useRef(false);
  const offset = useRef(0);
  // the build the server reported first after this page loaded; a different one later means a new deployment
  const build = useRef<string | null>(null);

  // events that have not ended yet, by the synced clock, are listed; one that has started is "happening now".
  // Checked again every minute, so a started event gets its badge and an ended one drops off without a reload.
  const minute = nowMs === null ? null : Math.floor(nowMs / 60_000);
  const nowLocal = minute === null ? null : torontoIso(minute * 60_000);
  const upcoming = useMemo(() => (nowLocal === null ? data.events : data.events.filter((e) => notEnded(e, nowLocal))), [data.events, nowLocal]);
  const live = (e: LibraryEvent) => nowLocal !== null && inProgress(e, nowLocal);
  const events = useMemo(() => applyFilter(upcoming, filter), [upcoming, filter]);
  const focusIndex = Math.max(0, events.findIndex((e) => e.id === focusId));
  const focus: LibraryEvent | undefined = events[focusIndex];
  const focusKey = focus?.id ?? null;

  const eventsRef = useRef(events);
  eventsRef.current = events;
  const allRef = useRef(data.events);
  allRef.current = data.events;
  const refreshedAt = useRef(0);

  const refreshEvents = useCallback(async () => {
    refreshedAt.current = Date.now();
    try {
      const r = await fetchJson("/api/events", FETCH_TIMEOUT_MS);
      if (r.ok && r.data) setData(r.data as EventsData);
    } catch {
      /* keep what we have */
    }
  }, []);
  const focusRef = useRef(focusIndex);
  focusRef.current = focusIndex;

  /** Move the featured event on by itself, around the next four. */
  const step = useCallback((delta: number) => {
    const count = Math.min(eventsRef.current.length, LIST_ROWS);
    if (!count) return;
    const from = focusRef.current < count ? focusRef.current : -1;
    setFocusId(eventsRef.current[(from + delta + count) % count].id);
  }, []);

  // Ask the control route what the phones want. While a phone is driving, the sign shows that filter and
  // that event; when the phones go quiet or leave, the route says so and the sign runs itself again.
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let wait = pollIdleSeconds * 1000;
      try {
        const r = await fetchJson("/api/control", FETCH_TIMEOUT_MS);
        if (!r.ok || !r.data) throw new Error(`control ${r.status}`);
        const s = r.data as ControlState;
        // This page has no build id of its own. It remembers the first one the server reports and reloads
        // when a later answer differs, so there is nothing that can disagree while one build is running.
        if (s.build) {
          build.current ??= s.build;
          if (s.build !== build.current) await reloadForNewBuild();
        }
        // A server restarted with another THEME or MOTION reports it here, and the sign switches in place: every
        // theme is in the stylesheet, so changing the attribute is enough. A theme asked for in the address
        // (?theme= while THEME_PREVIEW=1) is left as it is.
        const root = document.documentElement;
        if (isThemeId(s.theme) && root.dataset.themeSource !== "preview" && root.dataset.theme !== s.theme) {
          root.dataset.theme = s.theme;
          setTheme(s.theme);
        }
        if (isMotion(s.motion) && root.dataset.motion !== s.motion) root.dataset.motion = s.motion;
        if (typeof s.touch === "boolean") setTouch(s.touch);
        misses.current = 0;
        setOnline(true);
        setGuests(s.guests);
        // an answer sent before a tap on this screen was stored would start the carousel again: let it pass
        const beforeTap = !s.driven && Date.now() - tappedAt.current < TAP_GRACE_MS;
        if (beforeTap) {
          // keep what the tap set until the route has it
        } else if (s.driven) {
          setFilter(s.filter);
          if (s.focusId) setFocusId(s.focusId);
          // a phone picked an event this sign has not heard of yet: fetch the list again so both show the same thing
          if (s.focusId && !allRef.current.some((e) => e.id === s.focusId) && Date.now() - refreshedAt.current > 20_000) void refreshEvents();
        } else if (driven.current) {
          // a filter belongs to the people using it: when they stop, show everything again
          setFilter("all");
        }
        if (!beforeTap) {
          driven.current = s.driven;
          setAuto(!s.driven);
        }
        if (s.guests > 0) wait = POLL_ACTIVE_MS;
      } catch {
        if (++misses.current >= 2) setOnline(false);
      }
      if (!stopped) timer = setTimeout(poll, wait);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pollIdleSeconds, refreshEvents]);

  /**
   * A tap on a row of this sign (touchscreen only). It takes the same path as a pick from a phone: the event is
   * featured here at once and the carousel pauses, and the control route is told ("touch"), so every phone shows it
   * and the sign takes over again after IDLE_SECONDS. If the route does not answer, the next control answer says
   * nobody is driving and the carousel simply carries on.
   */
  const pick = useCallback((id: string) => {
    tappedAt.current = Date.now();
    driven.current = true;
    setAuto(false);
    setFocusId(id);
    void fetchJson("/api/control", FETCH_TIMEOUT_MS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "touch", code: JOIN_CODE, focusId: id }),
    }).catch(() => {});
  }, []);
  const openSheet = useCallback(
    (e: LibraryEvent) => {
      // the sheet holds the event on the sign too, like a tap on its row
      pick(e.id);
      setSheet(e);
    },
    [pick],
  );

  // keep the featured event valid when the clock, the filter or the data moves the list on
  useEffect(() => {
    if (events.length && !events.some((e) => e.id === focusId)) setFocusId(events[0].id);
  }, [events, focusId]);

  // the clock: ask the time server through /api/time, fall back to this device, and tick every ten seconds
  useEffect(() => {
    const sync = async () => {
      try {
        const r = await fetchJson("/api/time", FETCH_TIMEOUT_MS);
        const j = r.data as { now?: unknown; source?: unknown } | null;
        if (!r.ok || typeof j?.now !== "number" || typeof j.source !== "string") throw new Error("no time");
        offset.current = j.now - Date.now();
        setTimeSource(j.source);
      } catch {
        offset.current = 0;
        setTimeSource("device");
      }
      setNowMs(Date.now() + offset.current);
    };
    void sync();
    const resync = setInterval(sync, TIME_SYNC_MS);
    const tick = setInterval(() => setNowMs(Date.now() + offset.current), 10_000);
    return () => {
      clearInterval(resync);
      clearInterval(tick);
    };
  }, []);

  // The sign stays covered (it is laid out and drawn underneath, so its fonts load) until it is drawn as it will stay: the
  // theme's fonts loaded (and the featured title fitted to them, which useFitTitle does first), the theme's animated
  // background in place and the clock known. Then it fades in; with MOTION=off it simply appears. After REVEAL_MS it
  // shows whatever it has, so a slow font never keeps the sign blank.
  const [fontsReady, setFontsReady] = useState(false);
  const [backdropReady, setBackdropReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => setTimedOut(true), REVEAL_MS);
    void (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(() => live && setFontsReady(true)));
    const main = mainRef.current;
    const drawn = () => !hasBackdrop(theme) || !!main?.querySelector("[data-backdrop]");
    if (drawn()) setBackdropReady(true);
    const watch = new MutationObserver(() => drawn() && setBackdropReady(true));
    if (main) watch.observe(main, { childList: true });
    return () => {
      live = false;
      clearTimeout(timer);
      watch.disconnect();
    };
    // only the first load is held back; a later theme change is shown as it happens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const revealed = timedOut || (fontsReady && backdropReady && nowMs !== null);
  // once the cover has faded (300 ms), it and its turning mark are removed
  const [coverGone, setCoverGone] = useState(false);
  useEffect(() => {
    if (!revealed) return;
    const t = setTimeout(() => setCoverGone(true), 400);
    return () => clearTimeout(t);
  }, [revealed]);

  // with no public address set, phones are sent to the address this page was opened with
  useEffect(() => {
    if (!publicUrl) setOrigin(window.location.origin);
  }, [publicUrl]);

  // ask for the events list again every so often (EVENTS_REFRESH_SECONDS); cycle the featured event when nobody is driving
  useEffect(() => {
    const refresh = setInterval(refreshEvents, refreshSeconds * 1000);
    const rotate = setInterval(() => {
      if (!driven.current) step(1);
    }, carouselSeconds * 1000);
    return () => {
      clearInterval(refresh);
      clearInterval(rotate);
    };
  }, [step, carouselSeconds, refreshSeconds, refreshEvents]);

  const windowStart = Math.min(Math.max(0, focusIndex - (LIST_ROWS - 1)), Math.max(0, events.length - LIST_ROWS));
  const rows = events.slice(windowStart, windowStart + LIST_ROWS);
  const rowIds = rows.map((e) => e.id).join(",");
  // An address only this device can open (a kiosk browser at http://localhost:3200) is no use to a phone. Then,
  // and for the moment before the page has read its own address, the footer offers the Library's public events
  // calendar instead of phone browsing. Nothing on the sign asks for setup: to turn phone browsing on, set
  // PUBLIC_URL to an address phones can reach (see docs/03-sign-display.md).
  const reachable = origin !== "" && !isLoopback(origin);
  const joinUrl = reachable ? `${origin.replace(/\/+$/, "")}/join?code=${JOIN_CODE}` : "";
  // the same calendar footer while phone control is not answering, instead of announcing it
  const phoneReady = reachable && online;
  const clock = nowMs === null ? null : nowParts(new Date(nowMs));

  // measure the featured card and the selected row; again whenever the display or the fonts change the layout
  const measure = useCallback(() => {
    const main = mainRef.current;
    const card = main?.querySelector<HTMLElement>("[data-featured]");
    const row = focusKey ? main?.querySelector<HTMLElement>(`[data-row="${focusKey}"]`) : null;
    if (!main || !card || !row) {
      setLink(null);
      return;
    }
    const m = main.getBoundingClientRect();
    const box = (el: HTMLElement): Box => {
      const r = el.getBoundingClientRect();
      return { left: r.left - m.left, right: r.right - m.left, top: r.top - m.top, height: r.height };
    };
    const u = designUnit(m.width, m.height, acid);
    // the line's thickness, elbow radius and offset are theme numbers in design pixels (packages/prototype-theme/theme.css)
    const css = getComputedStyle(main);
    const number = (name: string, fallback: number) => {
      const n = Number.parseFloat(css.getPropertyValue(name));
      return Number.isFinite(n) ? n : fallback;
    };
    // the line leaves the middle of the card, or in the lab's themes the middle of its date block, as in their designs
    const anchor = number("--connector-at-date-n", 0) === 1 ? (card.querySelector<HTMLElement>("[data-date]") ?? card) : card;
    const a = box(anchor);
    const c = { ...box(card), top: a.top, height: a.height };
    const r = box(row);
    // side by side (landscape): the line runs through the gap between the columns; stacked: down the left margin
    const sideBySide = r.left >= c.right;
    setLink({
      card: c,
      row: r,
      lineX: sideBySide ? (c.right + r.left) / 2 : c.left - number("--connector-offset-n", 30) * u,
      cardX: sideBySide ? c.right : c.left,
      thick: number("--connector-n", 12) * u,
      radius: number("--connector-radius-n", 0) * u,
      unit: u,
    });
  }, [focusKey, acid]);

  // measured again when the theme changes, since the layout moves with it
  useLayoutEffect(() => {
    measure();
  }, [measure, rowIds, filter, theme]);

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const ro = new ResizeObserver(measure);
    ro.observe(main);
    document.fonts?.ready.then(measure);
    // A theme whose line leaves the date block measures a part of the card that slides in with each new event,
    // so it is measured again once the slide has finished.
    const settled = (e: AnimationEvent) => {
      if (e.animationName === "feature-in") measure();
    };
    main.addEventListener("animationend", settled);
    return () => {
      ro.disconnect();
      main.removeEventListener("animationend", settled);
    };
  }, [measure]);

  // move the band in two beats: reach out to cover both rows, then release the one it left
  useEffect(() => {
    if (!link) {
      bandAt.current = null;
      setBand(null);
      return;
    }
    const target = link.row;
    const prev = bandAt.current;
    bandAt.current = target;
    const same = prev && prev.top === target.top && prev.height === target.height;
    // only stretch between rows of the same column; a resize or a column change just snaps
    if (!prev || same || prev.left !== target.left) {
      setBand(target);
      return;
    }
    const top = Math.min(prev.top, target.top);
    setBand({ ...target, top, height: Math.max(prev.top + prev.height, target.top + target.height) - top });
    const release = setTimeout(() => setBand(target), STRETCH_MS);
    return () => clearTimeout(release);
  }, [link]);

  const cardMid = link ? link.card.top + link.card.height / 2 : 0;
  const rowMid = link ? link.row.top + link.row.height / 2 : 0;
  const [clockTime, clockSuffix] = splitTime(clock?.time ?? " ");

  return (
    <main
      ref={mainRef}
      data-time-source={timeSource}
      data-touch={touch || undefined}
      className={`screen fixed inset-0 flex flex-col overflow-hidden bg-surface text-ink acid:leading-[1.3] ${acid ? acidAccent(rows.findIndex((e) => e.id === focusKey)) : ""} ${touch ? TOUCH_SURFACE : ""}`}
    >
      {/* the theme's static background (nothing in tmu-libraries); main is fixed, so this sits behind everything */}
      <div aria-hidden="true" className="theme-backdrop" />
      {/* the theme's animated background, loaded only for a theme that has one (acid-rave) */}
      <ThemeBackdrop theme={theme} />
      {acid && <AcidTicker />}
      <header className={`flex h-190 shrink-0 items-center justify-between bg-header px-56 text-header-ink landscape:h-150 ${HEADER_THEMES}`}>
        {/* The official TMU Libraries lock-up, used in full colour on white as the brand requires.
            The padding is the clear space: half a gold bar on every side. The lab's themes carry the DME Lab's name
            and wayfinding mark instead, as in their designs (never beside the lock-up). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/tmu-libraries.png" alt="Toronto Metropolitan University Libraries" className={`h-150 w-auto landscape:h-118 ${LOCKUP_THEMES}`} />
        <LabLockup />
        <p className="text-right leading-tight">
          <span className="block fs-30 puncher:fs-26 puncher:leading-[1.4] puncher:text-ink-muted library:pt-10 library:fs-28 library:leading-none acid:fs-26 acid:leading-[1.3]">{clock?.date ?? " "}</span>
          {/* the puncher and acid themes set the figures in their display faces, as in their designs */}
          <span className="block fs-52 font-bold puncher:leading-[0.95] library:mt-10 library:fs-60 library:leading-none library:tracking-[-0.02em] acid:font-display acid:fs-50 acid:font-normal acid:leading-[1.05] acid:text-ink-hot">
            <span className="puncher:font-display puncher:fs-76 puncher:font-black puncher:tracking-[-0.01em]">{clockTime}</span>
            {clockSuffix && <span className="puncher:fs-40 puncher:tracking-[-0.01em] acid:fs-24">{clockSuffix}</span>}
          </span>
        </p>
      </header>

      {/* a fixed height, so the row does not change when the filter box comes and goes. The library theme's
          portrait headline has two parts, "Workshops and" in a light italic with a short rule, then "events". The
          acid theme's ticker says it instead, so its headline is for screen readers only. */}
      <div className="flex h-122 shrink-0 items-end justify-between bd-t-4 border-rule px-56 pb-20 pt-32 puncher:border-transparent landscape:h-90 landscape:pb-12 landscape:pt-14 puncher:px-64 puncher:portrait:h-144 puncher:portrait:items-start puncher:portrait:pb-0 puncher:portrait:pt-32 puncher:landscape:h-96 puncher:landscape:pt-10 library:bd-t-5 library:px-80 library:portrait:h-271 library:portrait:items-start library:portrait:pb-0 library:portrait:pt-30 acid:sr-only">
        <h1 className="fs-66 font-bold leading-none landscape:fs-54 puncher:fs-74 puncher:tracking-[-0.028em] puncher:landscape:fs-66">
          <span className="library:font-soft library:font-light library:italic library:tracking-[-0.025em] library:portrait:flex library:portrait:items-center library:portrait:gap-30 library:portrait:fs-74 library:portrait:leading-[1.05]">
            Workshops and
            <span aria-hidden="true" className="hidden library:portrait:mt-16 library:portrait:block library:portrait:h-3 library:portrait:w-110 library:portrait:bg-ink" />
          </span>{" "}
          <span className="library:portrait:block library:portrait:fs-110 library:portrait:leading-[0.98] library:portrait:tracking-[-0.03em]">events</span>
        </h1>
        {/* the filter a phone has applied; nothing while the sign shows all events (acid shows it beside "Coming up") */}
        {filter !== "all" && !acid && <FilterLabel filter={filter} />}
      </div>

      {/* tmu-libraries keeps clear space between the last row and the footer band; the rows give it up */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col px-56 landscape:grid landscape:grid-cols-2 landscape:grid-rows-1 landscape:gap-96 landscape:pb-12 portrait:tmu:pb-28 landscape:tmu:pb-20 puncher:px-64 library:px-84 acid:px-0 acid:landscape:pb-20 acid:landscape:grid-cols-[calc(var(--u)*842)_minmax(0,1fr)] acid:landscape:gap-48 acid:landscape:pr-56 square:flex square:gap-0 squat:grid-cols-[calc(var(--u)*860)_minmax(0,1fr)] squat:gap-64">
        {focus ? (
          acid ? (
            <AcidFeatured event={focus} live={live(focus)} auto={auto} carouselSeconds={carouselSeconds} theme={theme} onSignUp={touch ? () => openSheet(focus) : undefined} />
          ) : (
            <Featured event={focus} live={live(focus)} auto={auto} carouselSeconds={carouselSeconds} theme={theme} onSignUp={touch ? () => openSheet(focus) : undefined} />
          )
        ) : (
          <p className="py-80 fs-40 acid:px-56">No upcoming events to show. Check back soon.</p>
        )}

        <section className="flex min-h-0 flex-1 flex-col pt-22 landscape:pt-0 puncher:portrait:pt-28 library:portrait:pt-43 acid:pl-64 acid:portrait:pt-10 square:pt-22 puncher:square:pt-28 library:square:pt-40">
          {acid ? (
            <div className="-ml-8 flex shrink-0 items-center gap-32 pr-56">
              <ComingUp />
              {filter !== "all" && <FilterLabel filter={filter} />}
            </div>
          ) : (
            <ComingUp />
          )}
          {/* data-bleed: acid-rave's rows run 20 design pixels past the right edge of a portrait screen, as in its design */}
          <ul data-bleed={acid || undefined} className="flex min-h-0 flex-1 flex-col puncher:gap-14 puncher:pt-16 library:gap-6 library:pt-18 acid:mt-14 acid:gap-26 acid:portrait:-mr-20 acid:landscape:gap-20">
            {rows.map((e, i) =>
              acid ? (
                <AcidRow key={e.id} event={e} index={i} active={e.id === focusKey} live={live(e)} onPick={touch ? pick : undefined} />
              ) : (
                <Row key={e.id} event={e} active={e.id === focusKey} live={live(e)} onPick={touch ? pick : undefined} />
              ),
            )}
            {/* keep four slots, so a short list does not stretch its rows */}
            {Array.from({ length: LIST_ROWS - rows.length }, (_, i) => (
              <li key={`empty-${i}`} aria-hidden="true" className="min-h-0 flex-1" />
            ))}
          </ul>
        </section>
      </div>

      {/* The link between the list and the big card. A band with a blue left edge sits behind the selected row;
          when the selection changes it stretches to the new row, lets go of the old one, and a light sweep
          crosses it. A blue line runs from the middle of the card to the middle of that row. Positions are
          measured from the layout, so they are inline styles; thickness is in design pixels. The colours, the
          band's corners and the line's shape come from the theme: in the editorial themes the band is the selected
          row's panel colour and the line is a bracket with rounded elbows; in acid-rave it is a glowing zigzag. */}
      {/* dynamic-style: the band's box is measured from the selected row */}
      {band && (
        <div
          aria-hidden="true"
          data-band
          className="pointer-events-none absolute z-0 overflow-hidden rounded-row bd-l-12 border-highlight-edge bg-highlight transition-[top,height] duration-300 ease-out motion-calm:transition-none"
          style={{ left: band.left, width: band.right - band.left, top: band.top, height: band.height }}
        >
          <span key={focusKey} className="absolute inset-y-0 left-0 block w-full animate-sheen bg-linear-to-r from-transparent via-sheen to-transparent motion-calm:hidden motion-calm:animate-none" />
        </div>
      )}
      {/* dynamic-style: the three line segments run between measured positions of the card and the row */}
      {link && (
        <>
          <span
            aria-hidden="true"
            data-line="card"
            className="pointer-events-none absolute h-12 -translate-y-1/2 bg-connector transition-[top] duration-500 ease-out motion-calm:transition-none editorial:hidden acid:hidden"
            style={{ left: Math.min(link.lineX, link.cardX), width: Math.abs(link.cardX - link.lineX), top: cardMid }}
          />
          <span
            aria-hidden="true"
            data-line="run"
            className="pointer-events-none absolute w-12 -translate-x-1/2 bg-connector transition-[top,height] duration-500 ease-out motion-calm:transition-none editorial:hidden acid:hidden"
            style={{ left: link.lineX, top: `calc(${Math.min(cardMid, rowMid)}px - var(--u) * 6)`, height: `calc(${Math.abs(rowMid - cardMid)}px + var(--u) * 12)` }}
          />
          <span
            aria-hidden="true"
            data-line="row"
            className="pointer-events-none absolute h-12 -translate-y-1/2 bg-connector transition-[top] duration-500 ease-out motion-calm:transition-none editorial:hidden acid:hidden"
            style={{ left: link.lineX, width: link.row.left - link.lineX, top: rowMid }}
          />
          {/* dynamic-style: the bracket's two elbows, from the card and from the row to the middle of the run */}
          <span
            aria-hidden="true"
            data-line="card-elbow"
            className="pointer-events-none absolute hidden border-connector transition-[top,height,left,width] duration-500 ease-out motion-calm:transition-none editorial:block"
            style={elbow(link.cardX, cardMid, link.lineX, (cardMid + rowMid) / 2, link.thick, link.radius)}
          />
          <span
            aria-hidden="true"
            data-line="row-elbow"
            className="pointer-events-none absolute hidden border-connector transition-[top,height,left,width] duration-500 ease-out motion-calm:transition-none editorial:block"
            style={elbow(link.row.left, rowMid, link.lineX, (cardMid + rowMid) / 2, link.thick, link.radius)}
          />
          {/* acid-rave: a zigzag bolt with a soft glow (a wider, fainter stroke under it, not a blur filter) */}
          {acid && <AcidBolt points={boltPoints(link, cardMid, rowMid)} mirrored={boltPoints(link, cardMid, rowMid, -1)} thick={link.thick} />}
        </>
      )}

      {/* The phone invitation while phones can reach this sign and phone control answers; otherwise, quietly,
          the Library's events calendar, with nothing said about why. It switches back by itself. */}
      <footer
        data-footer={phoneReady ? "phone" : "calendar"}
        data-join-url={phoneReady ? joinUrl : ""}
        data-calendar-url={phoneReady ? undefined : calendarUrl}
        className={`flex shrink-0 flex-col bg-footer px-56 pb-22 pt-28 text-footer-ink landscape:pb-14 landscape:pt-12 editorial:pt-16 ${FOOTER_THEMES}`}
      >
        {/* the content row has a fixed height, the QR code's, so the credit line below never moves it. In the
            editorial themes the footer is not a band: the QR code gets a black frame of its own, and in the puncher
            theme the text sits on a panel beside it. */}
        <div className={`flex h-180 items-center gap-36 landscape:h-112 puncher:gap-16 ${FOOTER_ROW_THEMES}`}>
          {phoneReady ? (
            <Qr value={joinUrl} label="QR code to browse these events on your phone" className={FOOTER_QR} />
          ) : (
            <Qr value={calendarUrl} label="QR code for the Library's events calendar" className={FOOTER_QR} />
          )}
          {phoneReady ? (
            <div className={`flex-1 leading-tight ${FOOTER_PANEL}`}>
              <p className={`fs-44 font-bold landscape:fs-34 ${FOOTER_TITLE_THEMES}`}>Browse on your phone</p>
              {/* Portrait: the address ends the first line and the code starts the second, on purpose, so the code is
                  never left alone on a line of its own. Landscape has room for one line. The code never breaks. */}
              {/* acid-rave runs the line on as its design does: the address wraps to the second line when it does
                  not fit, and "and enter" stays with the code */}
              <p className="mt-6 fs-28 landscape:fs-24 puncher:mt-8 puncher:leading-[1.45] puncher:portrait:fs-24 library:mt-4 library:leading-[1.4] library:portrait:fs-24 acid:mt-8 acid:leading-[1.4] acid:tracking-[-0.02em]">
                <span className="block landscape:inline acid:inline">
                  Scan the code, or go to <span className="font-bold text-footer-link acid:whitespace-nowrap">{shortUrl(origin)}/join</span>
                </span>{" "}
                <span className="mt-4 block landscape:mt-0 landscape:inline puncher:mt-0 library:mt-0 acid:mt-0 acid:inline acid:whitespace-nowrap">
                  and enter{" "}
                  <span className="whitespace-nowrap rounded-control bg-code px-10 font-bold tracking-widest text-code-ink puncher:px-16 puncher:py-4 puncher:tracking-[0.08em] library:px-0 library:tracking-[0.08em] acid:py-3 acid:font-display acid:fs-25 acid:tracking-[inherit]">
                    {JOIN_CODE}
                  </span>
                </span>
              </p>
              {/* shown only while phones are connected; its line is always reserved, so the footer never shifts */}
              {/* acid-rave's design says what a phone can do here while none is browsing */}
              <p className="mt-10 h-30 fs-24 landscape:mt-4 landscape:h-28 landscape:fs-22 puncher:mt-4 puncher:fs-21 puncher:text-footer-muted library:mt-2 library:fs-22 library:text-footer-muted acid:mt-6 acid:h-34 acid:fs-26 acid:leading-[1.3] acid:tracking-[-0.02em] acid:landscape:fs-22">
                {guests > 0 ? `${guests} ${guests === 1 ? "person is" : "people are"} browsing now` : <span className="hidden acid:inline">Pick an event from your phone and it shows here</span>}
              </p>
            </div>
          ) : (
            <div className={`min-w-0 flex-1 leading-tight ${FOOTER_PANEL}`}>
              <p className={`fs-44 font-bold landscape:fs-34 ${FOOTER_TITLE_THEMES}`}>See all workshops and events</p>
              <p className="mt-6 truncate fs-28 font-bold landscape:fs-24 puncher:mt-8 puncher:portrait:fs-24 puncher:text-footer-link library:mt-4 library:portrait:fs-24 acid:mt-8 acid:text-footer-link">
                {shortUrl(calendarUrl)}
              </p>
            </div>
          )}
        </div>
        <Credit />
      </footer>
      {sheet && touch && <SignUpSheet event={sheet} onClose={() => setSheet(null)} />}
      {debugFps && <FpsOverlay />}
      {/* The cover that holds the first load back (see revealed): a sheet of the ground colour over the sign rather
          than the sign at opacity 0, so the sign underneath is already drawn (the acid rave blobs take a moment),
          with the loading mark in the middle. It is in the server's HTML, so it is the first thing painted. */}
      {!coverGone && (
        <div
          role="status"
          data-cover={revealed ? "off" : "on"}
          className={`pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-surface transition-opacity duration-300 ${revealed ? "opacity-0" : ""}`}
        >
          <LoadingMark className="size-96" />
          {!revealed && <span className="sr-only">Loading</span>}
        </div>
      )}
    </main>
  );
};

/**
 * On a touchscreen: no text selection, no long-press menu and no double-tap zoom anywhere on the sign, so a tap
 * that lingers or repeats does nothing but tap.
 */
const TOUCH_SURFACE = "select-none touch-manipulation [-webkit-touch-callout:none]";

/** The label for the filter a phone has applied. */
const FilterLabel = ({ filter }: { filter: EventFilter }) => (
  <p
    data-filter={filter}
    className="rounded-control bd-3 border-ink bg-panel px-18 py-6 fs-28 font-bold shadow-panel puncher:border-transparent puncher:px-28 puncher:portrait:mt-13 library:bg-surface acid:bd-4 acid:border-ink-hot acid:font-display acid:fs-24 acid:font-normal acid:uppercase acid:text-ink-hot"
  >
    {FILTER_LABEL[filter]}
  </p>
);

/** "Coming up" above the list; acid-rave sets it in its display face with "up" in pink. */
const ComingUp = () => (
  <h2 className="shrink-0 bd-b-4 border-rule pb-10 fs-34 font-bold editorial:border-transparent puncher:pb-0 puncher:fs-40 puncher:leading-[1.1] puncher:tracking-[-0.015em] library:flex library:items-center library:gap-22 library:pb-0 library:font-soft library:font-light library:italic library:fs-44 library:leading-[1.3] library:tracking-[-0.025em] acid:bd-b-0 acid:pb-0 acid:font-display acid:fs-54 acid:font-normal acid:uppercase acid:leading-[1.3] acid:landscape:fs-44">
    <span>
      Coming <span className="acid:text-tone-1">up</span>
    </span>
    <span aria-hidden="true" className="hidden library:mt-8 library:block library:h-2 library:w-90 library:bg-ink" />
  </h2>
);

/**
 * The gold date block: "Thu · Dec" on one small line, the day number large below it. The number is as large
 * as the block allows: with tabular figures two digits are 1.16 em wide, so fs-140 leaves about 25 design
 * pixels each side of "28" in the 200 block and fs-76 about 15 in the 112 block. "Wed · May" is the widest
 * small line (about 4.7 em). The negative margins trim each line box to its ink in Replica (cap or figure
 * height down to the baseline), so the flex centring centres what is seen. Screen readers hear the full date.
 * The editorial themes stack weekday, day and month with the day in Polaris Condensed, at each design's sizes
 * and spacing. data-date marks the block the connector leaves from in those themes.
 */
const DateBlock = ({ iso, large, muted }: { iso: string; large?: boolean; muted?: boolean }) => {
  const p = eventParts(iso);
  // muted: a row that is not featured. tmu-libraries keeps every block gold; the editorial themes make the
  // others pale (with an inner outline in the library theme), so the featured row's gold block stands out.
  const colours = muted ? "bg-date-muted text-date-muted-ink shadow-[inset_0_0_0_calc(var(--u)*1.5)_var(--color-date-muted-rule)]" : "bg-date text-date-ink";
  // In the puncher theme the blocks fill the card's corner and the row's height at its left edge.
  const size = large
    ? "size-200 gap-16 editorial:gap-0 puncher:h-auto puncher:w-214 puncher:self-stretch puncher:rounded-none puncher:rounded-br-[calc(var(--u)*30)] library:h-auto library:w-150 library:self-stretch"
    : "size-112 gap-8 editorial:gap-0 puncher:h-auto puncher:w-132 puncher:self-stretch puncher:rounded-none library:h-98 library:w-100";
  const small = large ? "fs-34 puncher:fs-32 library:fs-26" : "fs-19 puncher:fs-22 library:fs-19";
  const number = large
    ? "fs-140 puncher:mb-8 puncher:mt-10 puncher:fs-136 puncher:leading-[0.82] puncher:landscape:mb-4 puncher:landscape:mt-6 puncher:landscape:fs-112 library:mb-6 library:mt-8 library:fs-92 library:leading-[0.8] library:landscape:mb-4 library:landscape:mt-4 library:landscape:fs-80"
    : "fs-76 puncher:mb-5 puncher:mt-6 puncher:fs-64 puncher:leading-[0.8] library:mb-4 library:mt-5 library:fs-52 library:leading-[0.8]";
  return (
    <div data-date className={`flex shrink-0 flex-col items-center justify-center rounded-tile font-bold leading-none ${colours} ${size}`}>
      <span className="sr-only">{`${p.weekday}, ${p.month} ${p.day}`}</span>
      <span aria-hidden="true" className={`-mb-[0.16em] -mt-[0.14em] whitespace-nowrap editorial:my-0 ${small}`}>
        {p.weekdayShort}
        <span className="editorial:hidden">
          <span className="mx-[0.18em]">·</span>
          {p.monthShort}
        </span>
      </span>
      <span aria-hidden="true" className={`-mb-[0.16em] -mt-[0.13em] font-display tabular-nums lining-nums editorial:font-black editorial:tracking-[-0.02em] ${number}`}>
        {p.day}
      </span>
      <span aria-hidden="true" className={`hidden whitespace-nowrap editorial:block ${small}`}>
        {p.monthShort}
      </span>
    </div>
  );
};

/**
 * Capitals on the featured card, for legibility at a distance: the title and the time, place and seats lines.
 * The presenter and description stay in sentence case, which reads better in running text. Set to false to
 * go back to sentence case; the title then returns to its tight tracking and 1.02 leading. Capitals have no
 * descenders, so their leading can close to 1, and they want normal tracking rather than tight. The lab's
 * themes keep their designs' sentence case either way.
 */
const FEATURED_CAPS = true;
const SENTENCE = { title: "leading-[1.02] tracking-tight", line: "" };
const caps = FEATURED_CAPS
  ? {
      title: "uppercase leading-none tracking-normal editorial:normal-case",
      line: "uppercase editorial:normal-case",
    }
  : SENTENCE;

/**
 * The featured title's size and box per theme. tmu-libraries: fs-62, three lines (two beside the "Happening now"
 * badge). The editorial themes: their designs' size, stepped down by useFitTitle until the title fits its box,
 * so a short title stays on one line at full size and a long one wraps to two or three smaller lines.
 */
const TITLE_THEMES = [
  "puncher:text-[length:calc(var(--u)*72*var(--fit,1))] puncher:leading-[1.02] puncher:tracking-[-0.025em] puncher:landscape:text-[length:calc(var(--u)*60*var(--fit,1))]",
  "library:text-[length:calc(var(--u)*90*var(--fit,1))] library:leading-none library:tracking-[-0.025em] library:landscape:text-[length:calc(var(--u)*76*var(--fit,1))]",
].join(" ");

interface FeaturedProps {
  event: LibraryEvent;
  live: boolean;
  auto: boolean;
  carouselSeconds: number;
  theme: string;
  /** touchscreen only: the QR code and its label become a button that opens the sign-up sheet */
  onSignUp?: () => void;
}

const Featured = ({ event: e, live, auto, carouselSeconds, theme, onSignUp }: FeaturedProps) => {
  const title = useRef<HTMLHeadingElement>(null);
  useFitTitle(title, `${e.id}|${e.title}|${live}|${theme}`);
  return (
    <article
      data-featured
      className="relative shrink-0 overflow-hidden rounded-panel bd-4 bd-l-12 border-card-rule border-l-featured-edge bg-panel shadow-panel landscape:self-start editorial:border-0 square:self-auto"
    >
      {/* keyed by the event, so each new event animates in while the frame and the line stay put; with less motion
          it fades in briefly instead. Every part has a fixed height, so the list never moves and no text is cut off
          at the bottom. */}
      <div key={e.id} className="animate-feature-in motion-calm:animate-fade-in">
        {/* the top is 30 design pixels taller than the middle and bottom give up, so the card keeps its height */}
        <div className="flex h-252 gap-28 p-26 puncher:items-center puncher:gap-30 puncher:p-0 puncher:pr-44 puncher:portrait:h-236 puncher:landscape:h-200 library:items-center library:gap-30 library:p-0 library:portrait:h-164 library:landscape:h-140">
          <DateBlock iso={e.start} large />
          <div className="flex min-w-0 flex-1 flex-col editorial:justify-center">
            {/* Three lines at most, tightly set: three lines of fs-62 need 186 design pixels in capitals (leading 1)
                or 190 in sentence case (1.02), and the top has 200 inside its padding. Checked with descenders on the
                last line (commas, and g, j, p, y in sentence case): they stay inside the clamp, and no bottom padding
                is added because it would show the tops of a fourth line. An event in progress keeps two lines so its
                33-pixel "Happening now" badge fits below. A word wider than the column (a long word in capitals
                beside the event image) breaks inside the word rather than being cut off at the side. Balanced
                wrapping where the browser has it (Chromium 114+); plain wrapping elsewhere. The editorial themes fit
                the title to a box instead (see TITLE_THEMES). */}
            <h2
              ref={title}
              className={`${live ? "line-clamp-2 puncher:max-h-160 library:max-h-110 library:landscape:max-h-90" : "line-clamp-3 puncher:max-h-220 puncher:landscape:max-h-184 library:max-h-164 library:landscape:max-h-140"} fs-62 font-bold ${caps.title} text-balance wrap-break-word ${TITLE_THEMES}`}
            >
              {e.title}
            </h2>
            {live && <LiveBadge className="mt-auto self-start fs-24 editorial:mt-12" />}
          </div>
          {/* the event's own image from LibCal, when it has one; a plain img because the host varies.
              LibCal rarely carries alt text and the title beside it says what the event is, so it is decorative. */}
          {e.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={e.image}
              alt={e.imageAlt}
              className="size-170 shrink-0 rounded-tile bd-2 border-rule-subtle bg-image-tile object-cover puncher:size-150 puncher:bd-0 library:size-150 library:bd-0 library:p-13 library:object-contain library:landscape:size-130 square:size-200 puncher:square:size-180 library:square:size-140"
            />
          )}
        </div>
        {/* 300 design pixels inside the padding, as before: the sign-up column (QR code and label) needs 297 */}
        <div className="flex h-336 gap-28 bd-t-4 border-card-rule px-26 py-18 puncher:gap-36 puncher:px-44 puncher:pb-23 puncher:pt-28 puncher:portrait:h-383 puncher:landscape:h-355 library:mt-22 library:h-312 library:gap-36 library:bd-t-2 library:px-0 library:pb-0 library:pt-24 library:landscape:h-300">
          {/* The facts are set large: three lines of fs-40 at leading 1.25 (150), the presenter (12 + 41) and two
              lines of description (8 + 68) make 279 of the 300. In landscape the text column is 520 wide, so the facts
              drop to fs-35 there: the widest seats text, "DROP IN, NO SIGN-UP NEEDED", is 578 at fs-40 and 506 at
              fs-35. The widest time ("10:30 A.M. TO 11:30 A.M.") is 461 at fs-40, so the time is never shortened.
              The editorial themes use their designs' smaller sizes and give the description three lines in portrait. */}
          <div className="min-w-0 flex-1 square:grid square:grid-cols-2 square:content-start square:gap-x-40">
            <div className={`fs-40 leading-tight landscape:fs-35 puncher:fs-28 puncher:leading-[1.35] library:fs-28 library:leading-[1.3] ${caps.line}`}>
              <p className="font-bold puncher:fs-32 puncher:leading-[1.25] library:fs-32">{timeRange(e)}</p>
              <p className="truncate">{e.online ? "Online" : e.location}</p>
              <p className="truncate">{seatsText(e)}</p>
            </div>
            <p className="mt-12 line-clamp-1 fs-30 leading-snug text-ink-muted square:col-start-1 puncher:mt-14 puncher:fs-23 puncher:leading-[1.3] library:mt-14 library:fs-25 library:leading-[1.3]">
              {e.presenter ? `With ${e.presenter}` : " "}
            </p>
            <p className="mt-8 line-clamp-2 fs-26 leading-copy square:col-start-2 square:row-span-2 square:row-start-1 square:mt-0 square:line-clamp-6 puncher:square:line-clamp-7 library:square:line-clamp-6 puncher:mt-12 puncher:fs-25 puncher:leading-[1.5] puncher:portrait:line-clamp-3 library:mt-10 library:fs-26 library:leading-[1.45] library:portrait:line-clamp-3">
              {e.description}
            </p>
          </div>
          {/* In the editorial themes the code and the label are one tile in a thick black frame */}
          <div className={`${onSignUp ? "relative " : ""}flex w-240 shrink-0 animate-qr-in flex-col items-center motion-calm:animate-fade-in editorial:overflow-hidden editorial:rounded-qr editorial:bd-6 editorial:border-qr-frame editorial:bg-qr-light puncher:w-268 puncher:self-end library:w-232 library:self-start`}>
            <Qr
              value={e.url}
              label={`QR code to sign up for ${e.title}`}
              className="size-240 overflow-hidden rounded-qr bd-4 border-qr-frame editorial:rounded-none editorial:bd-0 puncher:my-16 puncher:size-196 library:my-14 library:size-192"
            />
            <p className="mt-10 w-full rounded-control bg-inverse py-4 text-center fs-28 font-bold leading-snug text-inverse-ink editorial:mt-0 editorial:flex editorial:items-center editorial:justify-center editorial:rounded-none editorial:py-0 puncher:h-62 puncher:fs-30 library:h-54 library:fs-26">
              {e.registration ? "Sign up" : "Details"}
            </p>
            {onSignUp && <SignUpTap event={e} onOpen={onSignUp} />}
          </div>
        </div>
        {/* the address, and while the sign is cycling by itself a bar that counts down to the next event; its length
            is the carousel setting. The bar runs along the bottom of the card in tmu-libraries and along the top of
            the address in the other themes (on a faint track in library, as in its design). */}
        <div className="relative">
          <p className="flex h-56 items-center truncate bd-t-4 border-card-rule bg-url px-26 fs-30 font-bold text-url-ink puncher:h-81 puncher:px-44 puncher:pt-3 puncher:fs-27 library:mt-26 library:h-51 library:items-end library:border-progress-track library:px-0 library:fs-25 library:font-normal library:leading-[1.3]">
            {shortUrl(e.url)}
          </p>
          {/* dynamic-style: the duration comes from the CAROUSEL_SECONDS setting */}
          {auto && (
            <>
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 block h-8 bg-progress-track editorial:bottom-auto editorial:top-0 puncher:h-7 library:h-4" />
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 block h-8 origin-left animate-countdown bg-progress motion-calm:animate-none editorial:bottom-auto editorial:top-0 puncher:h-7 library:h-4"
                style={{ animationDuration: `${carouselSeconds}s` }}
              />
            </>
          )}
        </div>
      </div>
    </article>
  );
};

/**
 * One of four equal rows. Rows carry no QR code or address; the featured card is where people sign up. In the
 * puncher theme each row is a rounded panel; the selected one is clear, so the band behind it shows its colour.
 * In the library theme the gold date block marks the featured row, so its "Featured" tag is for screen readers.
 */
const Row = ({ event: e, active, live, onPick }: { event: LibraryEvent; active: boolean; live: boolean; onPick?: (id: string) => void }) => (
  <li
    data-row={e.id}
    aria-current={active}
    className="relative flex min-h-0 flex-1 items-center gap-24 rounded-row bd-b-2 border-rule-subtle bg-panel pl-32 pr-20 shadow-panel aria-current:bg-transparent editorial:border-transparent puncher:gap-28 puncher:overflow-hidden puncher:pl-0 puncher:pr-40 library:gap-28 library:pl-0 library:pr-0"
  >
    <DateBlock iso={e.start} muted={!active} />
    <div className="min-w-0 flex-1">
      {/* two lines of fs-42 and the meta line need 135 design pixels; a row is about 150 in either orientation.
          The puncher design keeps each title to one line; the library one allows two. */}
      <h3 className="line-clamp-2 fs-42 font-bold leading-heading puncher:line-clamp-1 puncher:fs-30 puncher:leading-[1.15] puncher:tracking-[-0.012em] library:fs-37 library:leading-[1.12] library:tracking-[-0.012em] library:text-balance">
        {e.title}
      </h3>
      <p className="mt-6 truncate fs-25 leading-copy text-ink-muted puncher:fs-23 library:mt-4 library:text-ink library:tabular-nums">
        {active && (
          <span className="mr-10 inline-block animate-tag-in rounded-control bg-tag px-8 font-bold text-tag-ink motion-calm:animate-none puncher:mr-12 puncher:px-16 puncher:py-5 puncher:fs-22 library:sr-only">
            Featured
          </span>
        )}
        {live && <LiveBadge className="mr-10" />}
        {eventParts(e.start).clock}
        <Separator />
        {e.online ? "Online" : e.location}
        <Separator />
        {seatsText(e)}
      </p>
    </div>
    {onPick && <RowTap event={e} active={active} onPick={onPick} />}
  </li>
);

/** The " · " between the parts of a row's meta line: lighter and more spaced out in the lab's themes. */
const Separator = () => (
  <>
    {" "}
    <span aria-hidden="true" className="text-separator puncher:mx-6 library:mx-12">
      ·
    </span>{" "}
  </>
);
