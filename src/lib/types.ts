/** Shared shapes for the screen, the phone controller and the API route. */

export type EventFilter = "all" | "in_person" | "online";

export interface LibraryEvent {
  id: string;
  title: string;
  /** local date-time in Toronto, for example "2026-12-04T15:00:00" */
  start: string;
  end: string;
  location: string;
  online: boolean;
  registration: boolean;
  seats: number | null;
  seatsLeft: number | null;
  presenter: string;
  description: string;
  categories: string[];
  calendar: string;
  /** the event's featured image in LibCal, when it has one */
  image: string | null;
  imageAlt: string;
  /** the LibCal event page, where people sign up */
  url: string;
}

export interface EventsData {
  fetchedAt: string;
  events: LibraryEvent[];
  /** true when LibCal could not be reached and the bundled snapshot is shown */
  sample: boolean;
}
