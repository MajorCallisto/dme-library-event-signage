/**
 * Optional Google Analytics 4 for the phone page only. Off unless GA_MEASUREMENT_ID is set: with it unset,
 * no Google script loads, no request goes to Google, no cookie is set and the security policy is unchanged.
 *
 *   GA_MEASUREMENT_ID  the id of a GA4 web stream, "G-" followed by letters and digits (for example
 *                      G-ABC123XYZ). Anything else is ignored, with one line in the server log.
 *   GA_STORE_COOKIES   "1" or "true" lets Google Analytics set its cookies (analytics_storage granted).
 *                      Otherwise it sends cookieless pings and sets no cookie. Default off.
 *
 * Both are read on the server when /join is requested, by src/middleware.ts for the page's security policy
 * and by src/app/join/page.tsx for the script, so a restart, not a new build, turns analytics on or off.
 * This module does not import "server-only" because the middleware imports it too. It reads no secret.
 */

const ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

/** The script's host, and the hosts GA4 sends its measurements to, as Google documents them for a CSP. */
const SCRIPT_SOURCE = "https://www.googletagmanager.com";
const CONNECT_SOURCES = ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"];

export type GaSettings = { id: string; storeCookies: boolean };

let warned = false;

/** The analytics settings, or null when analytics is off (unset, empty or not a GA4 measurement id). */
export const gaSettings = (): GaSettings | null => {
  const raw = (process.env.GA_MEASUREMENT_ID ?? "").trim();
  if (!raw) return null;
  if (!ID_PATTERN.test(raw)) {
    if (!warned) console.warn("GA_MEASUREMENT_ID is not a GA4 measurement id (G- followed by letters and digits). Analytics stays off.");
    warned = true;
    return null;
  }
  return { id: raw, storeCookies: /^(1|true)$/i.test((process.env.GA_STORE_COOKIES ?? "").trim()) };
};

/** The given security policy with the Google Analytics hosts added to script-src and connect-src, and nothing else. */
export const withGoogleAnalytics = (policy: string) =>
  policy
    .split("; ")
    .map((directive) =>
      directive.startsWith("script-src ") ? `${directive} ${SCRIPT_SOURCE}`
      : directive.startsWith("connect-src ") ? `${directive} ${CONNECT_SOURCES.join(" ")}`
      : directive,
    )
    .join("; ");
