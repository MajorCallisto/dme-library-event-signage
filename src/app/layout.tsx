import type { Metadata, Viewport } from "next";
import { join } from "node:path";
import { THEMES } from "tmu-prototype-theme";
import { fontFaces } from "../../packages/prototype-theme/fonts.mjs";
import { calendarUrl, motionSetting } from "@/lib/settings";
import { pageTheme } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Library Events Signage",
  description: "Upcoming TMU Libraries workshops and events from LibCal, for a portrait display, with phone control.",
  robots: { index: false, follow: false },
};

// the browser theme colour follows the theme, so it is worked out per request like the theme itself
export const generateViewport = async (): Promise<Viewport> => ({
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEMES[(await pageTheme()).theme].themeColor,
});

// @font-face rules for whichever font files were in public/fonts at build time, and the list of those files
// (see next.config.ts and packages/prototype-theme/fonts.mjs). The development server looks again on every
// request instead: next.config.ts is read only when it starts, so fonts copied in later (pnpm fonts) would
// otherwise be missing until a restart, and their themes would quietly fall back to the next font in the stack.
const builtFonts = { css: process.env.FONT_FACES ?? "", files: (process.env.FONT_FILES ?? "").split(",").filter(Boolean) };
const currentFonts = () => (process.env.NODE_ENV === "development" ? fontFaces({ dir: join(process.cwd(), "public", "fonts") }) : builtFonts);

const FONT_TYPES: Record<string, string> = { woff2: "font/woff2", woff: "font/woff", otf: "font/otf", ttf: "font/ttf" };

/**
 * The shell of every page. The theme (THEME, or ?theme= while THEME_PREVIEW=1) and the motion level (MOTION)
 * are read when the page is requested and written onto <html>, so the page arrives in its theme with no flash
 * and no script. Only the active theme's fonts are preloaded. The calendar address (CALENDAR_URL) is put on
 * <body> so that the error page, which runs only in the browser, can point people to the calendar.
 */
const RootLayout = async ({ children }: Readonly<{ children: React.ReactNode }>) => {
  const { theme, source } = await pageTheme();
  const { css: faces, files: fontFiles } = currentFonts();
  const preload = THEMES[theme].preload.flatMap((name) => fontFiles.filter((file) => file.startsWith(`${name}.`)));
  return (
    <html lang="en-CA" data-theme={theme} data-theme-source={source} data-motion={motionSetting()}>
      <head>
        {preload.map((file) => (
          <link key={file} rel="preload" href={`/fonts/${file}`} as="font" type={FONT_TYPES[file.split(".").pop() ?? ""]} crossOrigin="anonymous" />
        ))}
        {faces ? <style>{faces}</style> : null}
      </head>
      <body data-calendar-url={calendarUrl()} className="bg-surface font-body text-ink antialiased">
        {children}
      </body>
    </html>
  );
};

export default RootLayout;
