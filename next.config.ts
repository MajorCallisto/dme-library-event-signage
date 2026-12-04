import type { NextConfig } from "next";
import { join } from "node:path";
import { fontFaces } from "./packages/prototype-theme/fonts.mjs";

/**
 * Font files are not in the repository: Replica Std and Polaris Condensed are licensed to TMU, and the open
 * licence fonts (Inter) are copied in with them. `pnpm fonts` puts them in public/fonts under the names in
 * packages/prototype-theme/fonts.mjs, and they are picked up at the next build (the development server, which
 * reads this file only when it starts, looks again on every request: see src/app/layout.tsx); until then each theme uses the next font in its stack, Arial in the end. This is worked
 * out here and fixed into the build, because on some hosts the running app cannot look inside public/ when a
 * page is requested. So on any host, a device included, the fonts must be in place before `pnpm build`.
 * The brand pairs Replica Bold with Light; Regular is optional.
 */
const fonts = fontFaces({ dir: join(process.cwd(), "public", "fonts") });

// Everything comes from this site except event images, which LibCal serves from its own hosts.
// Next.js needs inline scripts to start the page, and development needs eval and a socket for hot reload.
const dev = process.env.NODE_ENV !== "production";

// FRAME_ANCESTORS: space-separated https origins allowed to show the sign inside a frame, such as a digital
// signage player's web view (for example https://example.cloud.appspace.com). Anything that is not an https
// origin is ignored. Unset or empty: only this site may frame it. Like every header here, it is fixed when the
// app is built (Next.js writes these headers into the build), so a change needs a new build.
const frameAncestors = (process.env.FRAME_ANCESTORS ?? "")
  .split(/\s+/)
  .filter((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.origin === value.replace(/\/$/, "");
    } catch {
      return false;
    }
  })
  .map((value) => value.replace(/\/$/, ""));
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors 'self'${frameAncestors.map((origin) => ` ${origin}`).join("")}`,
].join("; ");

const nextConfig: NextConfig = {
  // Opt-in, untested: BUILD_STANDALONE=1 makes `next build` also write .next/standalone, a self-contained
  // server (node server.js) that can be copied to a device without installing dependencies there.
  // public/ and .next/static must be copied in beside it by hand. Off by default: with pnpm on Windows
  // the standalone step needs permission to create symbolic links.
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  // send the title, description and noindex in the head for every visitor, not streamed in after it
  htmlLimitedBots: /.*/,
  // the sign runs full screen; the dev badge would sit on it
  devIndicators: false,
  // lets a test build sit beside a running server (NEXT_DIST_DIR=.next-verify); the control route reads it too
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // CONTENT_SECURITY_POLICY hands the policy to src/middleware.ts, which sends it for the phone page (see below)
  // FONT_FILES lists the files found, so the layout can preload the active theme's fonts
  env: { FONT_FACES: fonts.css, FONT_FILES: fonts.files.join(","), CONTENT_SECURITY_POLICY: csp },
  // basic hardening for every response; the pages need nothing from other sites except event images (and, on
  // the phone page while GA_MEASUREMENT_ID is set, Google Analytics: see src/middleware.ts)
  headers: async () => [
    // The phone page (/join) is left out here and gets the same policy from src/middleware.ts, which adds
    // Google Analytics' hosts only when GA_MEASUREMENT_ID is set. That setting is read when the page is
    // requested, which a header fixed into the build cannot follow. Keeping the two apart means no response
    // carries two policies.
    { source: "/:path((?!join$).*)", headers: [{ key: "Content-Security-Policy", value: csp }] },
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // X-Frame-Options cannot name other sites, so it is sent only when no other site may frame the sign;
        // otherwise frame-ancestors above, which modern browsers obey in its place, says who may
        ...(frameAncestors.length ? [] : [{ key: "X-Frame-Options", value: "SAMEORIGIN" }]),
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
};

export default nextConfig;
