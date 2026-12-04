"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/**
 * Animated theme backgrounds (phase 2 of the theme plan). Each theme that has one gets its own component, loaded
 * with next/dynamic only when that theme is showing, so its code never reaches a sign in another theme. Until it
 * loads (and on the server) the theme's static .theme-backdrop shows, so the page never flashes an empty ground.
 *
 * To add one: write src/components/backdrops/<Name>Backdrop.tsx (absolutely positioned, behind everything,
 * aria-hidden, moving by transform and opacity only, still under motion-calm: apart from a very slow drift, still
 * under motion-off:), and add the theme's id below. The puncher and library themes keep their static
 * backgrounds for now.
 */
const BACKDROPS: Record<string, ComponentType> = {
  "acid-rave": dynamic(() => import("./AcidBackdrop").then((m) => m.AcidBackdrop), { ssr: false }),
};

/** True when the theme has an animated background, which marks itself with data-backdrop once it is drawn. */
export const hasBackdrop = (theme: string) => Object.hasOwn(BACKDROPS, theme);

export const ThemeBackdrop =({ theme }: { theme: string }) => {
  const Backdrop = BACKDROPS[theme];
  return Backdrop ? <Backdrop /> : null;
};
