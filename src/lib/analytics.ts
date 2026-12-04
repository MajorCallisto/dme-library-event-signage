/**
 * Usage statistics for the phone page, sent to Google Analytics 4 only when it is on (GA_MEASUREMENT_ID, see
 * ga.ts). The page then loads Google's gtag script, which defines window.gtag. When analytics is off there is
 * no window.gtag and every function here does nothing, so the phone page can call them without checking.
 *
 * The events and their parameters are listed below and in docs/04-phone-control.md. Parameters carry only
 * fixed codes, counts and LibCal event ids: never the pass, the guest label, the join code or anything typed.
 */
import type { EventFilter } from "./types";

/** Why a join failed, from the control route's answer: 403, 429 (two messages) or no answer at all. */
export type JoinFailReason = "wrong_code" | "busy" | "rate_limited" | "unreachable";
/** How an event was picked: tapped in the list, or reached with Previous or Next. */
export type PickMethod = "list" | "previous" | "next";

type NoParams = Record<string, never>;

/** Every event the phone page sends, with its parameters. Names follow GA4's lower snake case. */
type AnalyticsEvents = {
  phone_join: NoParams;
  phone_rejoin: NoParams;
  phone_join_failed: { reason: JoinFailReason };
  phone_pick_event: { libcal_event_id: string; method: PickMethod };
  phone_filter: { filter: EventFilter };
  phone_signup_click: { libcal_event_id: string };
  phone_session_end: { session_seconds: number; pick_count: number };
  phone_connection_lost: NoParams;
};
type EventName = keyof AnalyticsEvents;
type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    /** Defined by the analytics script on the phone page, and only while analytics is on. */
    gtag?: (command: "event", name: string, params: Params) => void;
  }
}

/**
 * Send one event if analytics is on. phone_session_end is sent as the page goes away, so it asks gtag for
 * its beacon transport, which the browser delivers after the page has closed.
 */
export const track = <E extends EventName>(name: E, ...[params]: AnalyticsEvents[E] extends NoParams ? [] : [AnalyticsEvents[E]]) => {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", name, { ...params, ...(name === "phone_session_end" ? { transport_type: "beacon" } : {}) });
};
