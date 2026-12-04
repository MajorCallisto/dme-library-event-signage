/**
 * Network helpers for the two browser surfaces, the sign and the phone page. They are written for old
 * browsers on purpose: a display player may run a Chromium that is several years old, and
 * AbortSignal.timeout does not exist before Chromium 103 or Safari 16. Server code runs in Node.js and
 * does not need these.
 */

const CHECK_TIMEOUT_MS = 8000;

/**
 * Run a request with a time limit. `run` receives a signal to pass to fetch; the signal aborts after
 * `ms`, and the limit covers reading the body too, as long as that happens inside `run`.
 */
const withTimeout = async <T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Ask one of this application's own routes for JSON, uncached and with a time limit. Every request the
 * sign and the phone page make goes through here. Throws if the request fails or runs out of time.
 * `data` is null when the answer is not JSON.
 */
export const fetchJson = (url: string, ms: number, init: RequestInit = {}) =>
  withTimeout(ms, async (signal) => {
    const r = await fetch(url, { ...init, cache: "no-store", signal });
    const data: unknown = await r.json().catch(() => null);
    return { ok: r.ok, status: r.status, data };
  });

/**
 * Reload the page, but only if the server is answering. A reload into a server or a network that is
 * down leaves the browser on its own error page, which never tries again, and nobody is there to fix
 * it. So the page is requested first, quietly; if that fails the caller stays as it is and tries later.
 * Resolves to false when it did not reload.
 */
export const reloadIfServerAnswers = async (): Promise<boolean> => {
  try {
    const ok = await withTimeout(CHECK_TIMEOUT_MS, async (signal) => {
      const r = await fetch(window.location.href, { cache: "no-store", signal });
      // read to the end inside the time limit: a server that sends the headers and then stalls has not answered
      await r.text();
      return r.ok;
    });
    if (!ok) return false;
  } catch {
    return false; // no answer: stay on the page that is showing
  }
  window.location.reload();
  return true;
};

/** True for an address only this device can open, such as http://localhost:3200. A phone cannot use one. */
export const isLoopback = (url: string) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "localhost" || host.endsWith(".localhost") || /^127\./.test(host) || host === "[::1]" || host === "0.0.0.0";
  } catch {
    return false;
  }
};
