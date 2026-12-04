"use client";
import { useEffect, useState } from "react";

/**
 * A small frame-rate readout in the corner, for testing an animated theme on a player (a Raspberry Pi, a
 * BrightSign). Shown only with ?debug=fps, and only while THEME_PREVIEW=1 or in development (see page.tsx).
 * It counts animation frames each second and shows the last second, the lowest so far and the average; the
 * numbers are also on the element's data attributes, for a test to read.
 */
export const FpsOverlay = () => {
  const [stats, setStats] = useState({ now: 0, low: 0, avg: 0 });
  useEffect(() => {
    let frames = 0;
    let seconds = 0;
    let total = 0;
    let low = Infinity;
    let start = performance.now();
    let id = requestAnimationFrame(function tick(t) {
      frames++;
      if (t - start >= 1000) {
        const fps = Math.round((frames * 1000) / (t - start));
        seconds++;
        total += fps;
        // the first second includes loading, so it does not count towards the lowest
        if (seconds > 1) low = Math.min(low, fps);
        setStats({ now: fps, low: Number.isFinite(low) ? low : fps, avg: Math.round(total / seconds) });
        frames = 0;
        start = t;
      }
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <p
      data-fps={stats.now}
      data-fps-low={stats.low}
      data-fps-avg={stats.avg}
      className="fixed bottom-8 right-8 z-50 bg-inverse px-12 py-4 font-mono fs-20 leading-snug text-inverse-ink"
    >
      {stats.now} fps (low {stats.low}, avg {stats.avg})
    </p>
  );
};
