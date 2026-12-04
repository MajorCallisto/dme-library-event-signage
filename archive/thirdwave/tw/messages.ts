/**
 * The screen's message vocabulary, carried inside Third Wave envelopes.
 * Phone -> screen: controller.input { action, value }
 * Screen -> phone: plugin.unicast or plugin.broadcast { event, payload }
 */
import type { EventFilter, LibraryEvent } from "@/lib/types";

export const JOIN_CODE = (process.env.NEXT_PUBLIC_JOIN_CODE ?? "TMULIB").toUpperCase();

/** Phone -> screen actions */
export type PhoneAction =
  | { action: "hello"; value: Record<string, never> }
  | { action: "focus"; value: { id: string } }
  | { action: "next"; value: Record<string, never> }
  | { action: "prev"; value: Record<string, never> }
  | { action: "filter"; value: { filter: EventFilter } };

/** Screen -> phone events */
export interface ScreenToPhone {
  welcome: { label: string; color: string };
  /** the list the screen is showing, the filter in force and which event is featured */
  state: { events: LibraryEvent[]; filter: EventFilter; focusId: string | null };
}

const COLOURS = ["#004c9b", "#0077c8", "#002d72", "#00a9ef"];
export const guestStyle = (slot: number) => ({ label: `Guest ${slot + 1}`, color: COLOURS[slot % COLOURS.length] });
