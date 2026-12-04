import { NextResponse, type NextRequest } from "next/server";
import { isThemeId } from "tmu-prototype-theme";
import { gaSettings, withGoogleAnalytics } from "@/lib/ga";
import { THEME_PREVIEW_HEADER, themePreview } from "@/lib/settings";

/**
 * Runs for the two pages, the sign (/) and the phone page (/join), never for the API routes the sign polls.
 *
 * Theme preview. While THEME_PREVIEW=1, a valid ?theme=<id> on the page's address is passed to the root layout
 * in a request header, because a layout cannot see the query. Any such header a browser sent is removed first,
 * so with previews off the address cannot restyle a page.
 *
 * Security policy of the phone page (/join), and of that page only. Every other response takes its policy
 * from next.config.ts, which is fixed when the app is built. The phone page is the one page that may load
 * Google Analytics, and GA_MEASUREMENT_ID is read when the page is requested so that a restart, not a
 * rebuild, turns analytics on. A build-time header cannot follow a request-time setting, so next.config.ts
 * leaves /join out and this middleware sends its policy: the same build-time policy (passed in as
 * CONTENT_SECURITY_POLICY), plus Google's analytics hosts only while analytics is on. Leaving /join out of the
 * build-time rule, rather than overwriting its header here, means the page never carries two policies (which a
 * browser would combine, blocking the script). The sign's policy never names Google. GA_MEASUREMENT_ID: see
 * src/lib/ga.ts.
 */

// the build-time policy from next.config.ts, fixed into this file when the app is built
const BASE_POLICY = process.env.CONTENT_SECURITY_POLICY ?? "";

export const middleware = (request: NextRequest) => {
  const headers = new Headers(request.headers);
  headers.delete(THEME_PREVIEW_HEADER);
  const asked = request.nextUrl.searchParams.get("theme");
  if (themePreview() && isThemeId(asked)) headers.set(THEME_PREVIEW_HEADER, asked);
  const response = NextResponse.next({ request: { headers } });
  if (request.nextUrl.pathname === "/join") {
    const policy = gaSettings() ? withGoogleAnalytics(BASE_POLICY) : BASE_POLICY;
    if (policy) response.headers.set("Content-Security-Policy", policy);
  }
  return response;
};

// Node.js runtime: settings are read from the server's own environment on every request
export const config = { matcher: ["/", "/join"], runtime: "nodejs" };
