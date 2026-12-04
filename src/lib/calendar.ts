/**
 * The Library's public events calendar, for the screens that cannot read server settings. The server
 * resolves CALENDAR_URL (see settings.ts) and puts it on <body> as data-calendar-url; this default is
 * used only if that attribute is missing, as on the page shown when the root layout itself fails.
 */
export const DEFAULT_CALENDAR_URL = "https://calendar.library.torontomu.ca/calendar/events";

/** The calendar address the server put on the page, or the default. Browser only. */
export const pageCalendarUrl = () => document.body.dataset.calendarUrl || DEFAULT_CALENDAR_URL;
