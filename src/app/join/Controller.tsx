"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_MOTION, DEFAULT_THEME } from "tmu-prototype-theme";
import { type JoinFailReason, type PickMethod, track } from "@/lib/analytics";
import { FILTERS, type ControlRequest, type ControlState } from "@/lib/control";
import type { EventFilter, EventsData, LibraryEvent } from "@/lib/types";
import { FILTER_LABEL, applyFilter, inProgress, notEnded, torontoIso } from "@/lib/format";
import { LoadingMark } from "@/components/LoadingMark";
import { fetchJson } from "@/lib/net";
import { EventItem, HEADLINE, Headline, ON_SCREEN_FRAME, OUTLINE, OnScreen, PRESSED, PhoneHeader, PhonePage, UNPRESSED } from "./parts";

type Stage = "start" | "connecting" | "live" | "closed";
/** a request without the join code, which call() adds */
type NoCode<T> = T extends unknown ? Omit<T, "code"> : never;
type Sent = NoCode<ControlRequest>;

const POLL_MS = 1500;
const TIMEOUT_MS = 8000;
const LIST = 14;
const UNREACHABLE = "The screen did not answer. Try again in a moment.";

/**
 * The phone side: join with the code on the screen, then browse the same list. Tapping an event
 * features it on the big screen for everyone and shows its sign-up button here. "Sign up" opens
 * LibCal's registration form for that event directly, in the phone's own browser: the learner
 * fills it in on their own device and nothing they type passes through this application. The
 * page is drawn in the sign's theme (see parts.tsx).
 *
 * It talks to /api/control with ordinary requests: one to join, one every second and a half to
 * stay connected and see what is on the screen, and one for each change.
 *
 * When usage statistics are on (`analytics`), it reports joins, picks, filters, sign-up taps and the end of
 * each session through src/lib/analytics.ts, whose functions do nothing when they are off.
 */
export const Controller = ({
  initialCode,
  refreshSeconds,
  analytics,
}: {
  initialCode: string;
  /** EVENTS_REFRESH_SECONDS */
  refreshSeconds: number;
  /** true when usage statistics are collected (GA_MEASUREMENT_ID is set); changes the small print */
  analytics: boolean;
}) => {
  const [code, setCode] = useState(initialCode);
  const [stage, setStage] = useState<Stage>("start");
  const [label, setLabel] = useState<string | null>(null);
  const [all, setAll] = useState<LibraryEvent[]>([]);
  const [remote, setRemote] = useState<ControlState>({ driven: false, filter: "all", focusId: null, guests: 0, now: 0, build: "", theme: DEFAULT_THEME, motion: DEFAULT_MOTION, touch: false });
  const [error, setError] = useState<string | null>(null);
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  const guestId = useRef<string | null>(null);
  const joined = useRef("");
  const misses = useRef(0);
  // the server's clock minus this phone's, so "not ended yet" and "happening now" match the sign even if the phone's clock is off
  const offset = useRef(0);
  const refreshedAt = useRef(0);
  const statusRef = useRef<HTMLHeadingElement>(null);
  // for usage statistics: why the last request failed, when this session began (0: none open) and how many picks it had
  const failure = useRef<JoinFailReason>("unreachable");
  const sessionStart = useRef(0);
  const picks = useRef(0);

  /** One request to the control route. Throws with a message fit to show. */
  const call = useCallback(async (body: Sent): Promise<ControlState & { guestId?: string; label?: string }> => {
    let r: Awaited<ReturnType<typeof fetchJson>>;
    try {
      r = await fetchJson("/api/control", TIMEOUT_MS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, code: joined.current }),
      });
    } catch {
      // no answer, or none in time: the browser's own wording ("Failed to fetch") is no use to a person
      failure.current = "unreachable";
      throw new Error(UNREACHABLE);
    }
    const j = (r.data ?? {}) as Record<string, unknown>;
    if (!r.ok) {
      const message = typeof j.error === "string" ? j.error : UNREACHABLE;
      // the route answers 403 for a wrong code and 429 both when the screen is full and when the rate limit is hit
      failure.current = r.status === 403 ? "wrong_code" : r.status === 429 ? (/busy/i.test(message) ? "busy" : "rate_limited") : "unreachable";
      throw new Error(message);
    }
    if (typeof j.now === "number") offset.current = j.now - Date.now();
    return j as unknown as ControlState & { guestId?: string; label?: string };
  }, []);

  const loadEvents = useCallback(async () => {
    refreshedAt.current = Date.now();
    try {
      const r = await fetchJson("/api/events", TIMEOUT_MS);
      if (r.ok && r.data) setAll((r.data as EventsData).events);
    } catch {
      /* keep what we have */
    }
  }, []);

  /** Report the end of a session once, with its length and number of picks. */
  const endSession = useCallback(() => {
    if (!sessionStart.current) return;
    track("phone_session_end", { session_seconds: Math.round((Date.now() - sessionStart.current) / 1000), pick_count: picks.current });
    sessionStart.current = 0;
  }, []);

  const join = async () => {
    const rejoin = stage === "closed";
    setError(null);
    setStage("connecting");
    joined.current = code.trim().toUpperCase();
    try {
      const j = await call({ action: "join" });
      guestId.current = j.guestId ?? null;
      setLabel(j.label ?? null);
      setRemote(j);
      misses.current = 0;
      await loadEvents();
      setMinute(Math.floor((Date.now() + offset.current) / 60_000));
      setStage("live");
      sessionStart.current = Date.now();
      picks.current = 0;
      track(rejoin ? "phone_rejoin" : "phone_join");
    } catch (e) {
      track("phone_join_failed", { reason: failure.current });
      setError(e instanceof Error ? e.message : UNREACHABLE);
      setStage("start");
    }
  };

  // Joining replaces the form with the list, which would drop keyboard and screen reader focus on the floor.
  // Move it to the heading at the top of the list, which says "You are connected", so Tab carries on from the filters.
  useEffect(() => {
    if (stage === "live") statusRef.current?.focus();
  }, [stage]);

  // while joined: stay connected, mirror the screen, refresh the list, and say goodbye when the page goes away
  useEffect(() => {
    if (stage !== "live") return;
    const poll = async () => {
      if (document.hidden || !guestId.current) return;
      try {
        setRemote(await call({ action: "poll", guestId: guestId.current }));
        misses.current = 0;
      } catch {
        // the fourth miss in a row gives up and offers Rejoin; a request still in flight cannot report it twice
        if (++misses.current === 4) {
          endSession();
          track("phone_connection_lost");
          setStage("closed");
        }
      }
    };
    const leave = () => {
      endSession();
      if (!guestId.current) return;
      const body = JSON.stringify({ action: "leave", code: joined.current, guestId: guestId.current });
      navigator.sendBeacon?.("/api/control", new Blob([body], { type: "application/json" }));
    };
    const timer = setInterval(poll, POLL_MS);
    const refresh = setInterval(loadEvents, refreshSeconds * 1000);
    const clock = setInterval(() => setMinute(Math.floor((Date.now() + offset.current) / 60_000)), 20_000);
    const onVisible = () => void poll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(timer);
      clearInterval(refresh);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", leave);
    };
  }, [stage, call, loadEvents, refreshSeconds, endSession]);

  // the same list the screen works from: events that have not ended, under the filter in force
  const nowLocal = torontoIso(minute * 60_000);
  const events = useMemo(() => applyFilter(all.filter((e) => notEnded(e, nowLocal)), remote.filter).slice(0, LIST), [all, nowLocal, remote.filter]);
  const focus = remote.driven ? events.find((e) => e.id === remote.focusId) : undefined;

  // the screen is showing an event this phone has not heard of yet: fetch the list again
  useEffect(() => {
    if (stage === "live" && remote.driven && remote.focusId && !all.some((e) => e.id === remote.focusId) && Date.now() - refreshedAt.current > 20_000) void loadEvents();
  }, [stage, remote.driven, remote.focusId, all, loadEvents]);

  /** Ask the screen to show this filter and this event. Resolves to true when the screen accepted it. */
  const set = async (filter: EventFilter, focusId: string | null) => {
    if (!guestId.current) return false;
    setError(null);
    try {
      setRemote(await call({ action: "set", guestId: guestId.current, filter, focusId }));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : UNREACHABLE);
      return false;
    }
  };
  /** Feature one event, and count it once the screen has accepted it. */
  const pick = async (focusId: string, method: PickMethod) => {
    if (!(await set(remote.filter, focusId))) return;
    picks.current += 1;
    track("phone_pick_event", { libcal_event_id: focusId, method });
  };
  const step = (delta: number) => {
    if (!events.length) return;
    const from = focus ? events.indexOf(focus) : delta > 0 ? -1 : 0;
    void pick(events[(from + delta + events.length) % events.length].id, delta > 0 ? "next" : "previous");
  };
  const pickFilter = async (f: EventFilter) => {
    const first = applyFilter(all.filter((e) => notEnded(e, nowLocal)), f)[0];
    if (await set(f, first?.id ?? null)) track("phone_filter", { filter: f });
  };

  return (
    <PhonePage>
      <PhoneHeader label={stage === "live" ? label : null} />

      {stage !== "live" && (
        <section className="flex flex-1 flex-col gap-5 px-5 py-8">
          <h1 className={HEADLINE}>
            <Headline text="Browse workshops and events" />
          </h1>
          <p className="text-lg leading-snug">Enter the code shown on the screen. What you pick here shows on the big screen, and you sign up on your own phone.</p>
          <label className="text-lg font-bold">
            Code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              className="mt-1 block w-full rounded-control border-4 border-ink bg-surface px-3 py-3.5 text-3xl font-bold tracking-code text-ink puncher:border-2 puncher:border-rule puncher:bg-panel puncher:shadow-panel acid:border-ink-hot acid:font-display acid:font-normal"
            />
          </label>
          <button
            onClick={join}
            disabled={stage === "connecting" || code.trim().length < 4}
            className="flex items-center justify-center gap-3 rounded-control bg-primary px-4 py-4 text-xl leading-normal font-bold text-primary-ink disabled:opacity-60 acid:font-display acid:font-normal acid:uppercase"
          >
            {stage === "connecting" && <LoadingMark on="primary" className="size-6" />}
            {stage === "connecting" ? "Connecting" : stage === "closed" ? "Rejoin" : "Join"}
          </button>
          {stage === "closed" && <p className="text-base">Join again to keep browsing.</p>}
          {error && (
            <p role="alert" className="rounded-control border-4 border-ink bg-accent p-3 text-base text-accent-ink puncher:border-0">
              {error}
            </p>
          )}
          <p data-privacy className="mt-auto text-sm">
            {analytics
              ? "No account is needed here. This page collects anonymous usage statistics to help improve the service."
              : "No account is needed here, and this page keeps no record of who you are."}
          </p>
        </section>
      )}

      {stage === "live" && (
        <>
          <h1 ref={statusRef} tabIndex={-1} className={`px-5 pt-5 outline-none ${HEADLINE}`}>
            <Headline lead="You are connected." />
          </h1>
          <nav aria-label="Filter events" className="flex gap-2 px-5 pt-4">
            {FILTERS.map((f) => (
              <button key={f} onClick={() => void pickFilter(f)} aria-pressed={remote.filter === f} className={`flex-1 ${OUTLINE} ${remote.filter === f ? PRESSED : UNPRESSED}`}>
                {FILTER_LABEL[f]}
              </button>
            ))}
          </nav>

          {error && (
            <p role="alert" className="mx-5 mt-4 rounded-control border-4 border-ink bg-accent p-3 text-base text-accent-ink puncher:border-0">
              {error}
            </p>
          )}

          <section aria-live="polite" aria-label="On the screen" className={ON_SCREEN_FRAME}>
            {focus ? (
              <OnScreen event={focus} live={inProgress(focus, nowLocal)} onSignUp={() => track("phone_signup_click", { libcal_event_id: focus.id })} />
            ) : (
              <p className="px-4 py-3 text-base leading-snug">You are connected. Tap an event to show it on the screen.</p>
            )}
          </section>

          <div className="grid grid-cols-2 gap-2 px-5 pt-4">
            <button onClick={() => step(-1)} className={`${OUTLINE} ${UNPRESSED}`}>
              Previous
            </button>
            <button onClick={() => step(1)} className={`${OUTLINE} ${UNPRESSED}`}>
              Next
            </button>
          </div>

          <ul className="flex flex-1 flex-col px-5 pb-8 pt-4 puncher:gap-2.5 acid:gap-3">
            {events.length === 0 && <li className="py-6 text-base">No events match this filter.</li>}
            {events.map((e, i) => (
              <EventItem key={e.id} event={e} index={i} on={e.id === focus?.id} live={inProgress(e, nowLocal)} onPick={() => void pick(e.id, "list")} />
            ))}
          </ul>
        </>
      )}
    </PhonePage>
  );
};
