import "server-only";
import { resolveMotion, resolveTheme, type Motion, type ThemeId } from "tmu-prototype-theme";

/**
 * Settings read on the server when a page or route is requested, so a change needs a restart and not
 * a new build. A value that is missing, not a number or outside its range falls back to the default and
 * never stops the sign.
 *
 *   EVENTS_REFRESH_SECONDS  how often the events list is fetched again from LibCal (default 300, 30 to 3600)
 *   PUBLIC_URL              the address learners' phones can open; NEXT_PUBLIC_PUBLIC_URL is the older name
 *   CALENDAR_URL            the public events calendar the footer offers when phones cannot reach the sign
 *   LIBCAL_BASE, LIBCAL_CALENDAR_IDS  where the events come from (see events.ts)
 *   THEME                   the look: tmu-libraries (default), dme-puncher or library
 *   THEME_PREVIEW           1 lets ?theme=<id> on a page's address override THEME, for design review
 *   MOTION                  full (default), reduced or off
 *   TOUCH                   1 when the sign's screen is a touchscreen: rows can be tapped and the Sign up tile opens a sheet
 */

export const LIBCAL_BASE = (process.env.LIBCAL_BASE || "https://calendar.library.torontomu.ca").replace(/\/+$/, "");
export const CALENDAR_IDS = (process.env.LIBCAL_CALENDAR_IDS || "8236")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/** An http or https address as written, or null. */
const httpUrl = (value: string | undefined) => {
  try {
    const url = new URL((value ?? "").trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
};

/** A number setting within a range, or the default. */
export const numberSetting = (value: string | undefined, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return value?.trim() && Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};

export const eventsRefreshSeconds = () => numberSetting(process.env.EVENTS_REFRESH_SECONDS, 300, 30, 3600);

// Read through a variable name on purpose: Next.js fixes a literal process.env.NEXT_PUBLIC_ value into the
// build, and the older setting should be read when the page is requested, as PUBLIC_URL is.
const OLD_PUBLIC_URL = "NEXT_PUBLIC_PUBLIC_URL";

/**
 * The address phones are sent to, as an origin such as https://events.example.org, or "" when neither
 * setting holds an http or https address (the sign then uses the address it was opened with).
 */
export const publicUrl = () => httpUrl(process.env.PUBLIC_URL || process.env[OLD_PUBLIC_URL])?.origin ?? "";

/**
 * The Library's public events calendar, for the footer when phone browsing is off: CALENDAR_URL if it is an
 * http or https address, otherwise LibCal's public events calendar page on LIBCAL_BASE, which by default is
 * https://calendar.library.torontomu.ca/calendar/events ("TMU Libraries Workshops").
 */
export const calendarUrl = () =>
  httpUrl(process.env.CALENDAR_URL)?.href ?? `${LIBCAL_BASE}/calendar/events`;

// each unknown value is reported once per server process, not on every request
const warned = new Set<string>();
const warnOnce = (setting: string, problem: string | null) => {
  if (!problem || warned.has(`${setting}:${problem}`)) return;
  warned.add(`${setting}:${problem}`);
  console.warn(`[settings] ${setting}: ${problem}`);
};

/** The theme from THEME, checked against the known themes; unknown values fall back to the default with a warning. */
export const themeSetting = (): ThemeId => {
  const { theme, problem } = resolveTheme(process.env.THEME);
  warnOnce("THEME", problem);
  return theme;
};

/** The request header in which src/middleware.ts passes a valid ?theme= on to the layout, only while previews are on. */
export const THEME_PREVIEW_HEADER = "x-theme-preview";

/** True when THEME_PREVIEW=1: then ?theme=<id> may override THEME for one page, for screenshots and design review. */
export const themePreview = () => process.env.THEME_PREVIEW?.trim() === "1";

/** How much the sign and the phone page move, from MOTION: full (default), reduced or off. */
export const motionSetting = (): Motion => {
  const { motion, problem } = resolveMotion(process.env.MOTION);
  warnOnce("MOTION", problem);
  return motion;
};

/**
 * True when TOUCH=1: the sign is on a touchscreen. Off by default, because the displays planned so far take no
 * input: then the sign draws nothing tappable and the control route refuses the sign's "touch" request, so a
 * public address offers no way to change the sign without joining from a phone.
 */
export const touchSetting = () => process.env.TOUCH?.trim() === "1";
