"use client";
import { CalendarScreen } from "@/components/CalendarScreen";
import "./globals.css";

// the licensed fonts, as in layout.tsx, which this page replaces
const faces = process.env.FONT_FACES ?? "";

/**
 * Shown if the root layout itself fails, so it brings its own <html> and <body>. Without the layout there is
 * no calendar address from the server on <body>, so the calendar screen uses its built-in default, and no
 * theme or motion setting on <html>, so it is drawn in the default theme (tmu-libraries) and follows only the
 * device's reduced-motion setting.
 */
const GlobalError = () => (
  <html lang="en-CA">
    <head>
      <title>Library Events Signage</title>
      {faces ? <style>{faces}</style> : null}
    </head>
    <body className="bg-surface font-body text-ink antialiased">
      <CalendarScreen />
    </body>
  </html>
);

export default GlobalError;
