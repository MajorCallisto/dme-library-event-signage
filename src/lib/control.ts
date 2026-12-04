/** Shapes shared by the sign, the phone page and the control route. */
import type { Motion, ThemeId } from "tmu-prototype-theme";
import type { EventFilter } from "@/lib/types";

export const JOIN_CODE = (process.env.NEXT_PUBLIC_JOIN_CODE ?? "TMULIB").toUpperCase();

export const FILTERS: EventFilter[] = ["all", "in_person", "online"];

/** What the control route answers with: what the phones have asked the sign to show. */
export interface ControlState {
  /** true while a phone is connected and one has acted within IDLE_SECONDS; otherwise the sign runs itself */
  driven: boolean;
  filter: EventFilter;
  focusId: string | null;
  /** phones connected now */
  guests: number;
  /** the server's clock, in milliseconds, so phones work out "not ended yet" and "happening now" the same way the sign does */
  now: number;
  /** which build answered; a sign running an older build reloads itself */
  build: string;
  /** the THEME setting the server is running with; a sign showing another switches to it (unless it is a ?theme= preview) */
  theme: ThemeId;
  /** the MOTION setting the server is running with; the sign follows it */
  motion: Motion;
  /** the TOUCH setting: true when the sign's own screen takes taps (rows feature an event, the Sign up tile opens a sheet) */
  touch: boolean;
}

/**
 * What a phone sends, and the one thing the sign sends. Every request carries the join code shown on the sign; guestId
 * is the signed pass that joining returns. "touch" comes from the sign itself when a learner taps a row on a
 * touchscreen (TOUCH=1); it carries no pass, because the sign never joins.
 */
export type ControlRequest =
  | { action: "touch"; code: string; focusId: string }
  | { action: "join"; code: string }
  | { action: "poll"; code: string; guestId: string }
  | { action: "leave"; code: string; guestId: string }
  | { action: "set"; code: string; guestId: string; filter: EventFilter; focusId: string | null };
