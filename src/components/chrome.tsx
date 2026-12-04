import { RingMark } from "./Credit";

/**
 * The top of the sign, shared by the sign and the error poster so the two stay the same shape in every theme.
 * The default classes are tmu-libraries; each theme's header spacing follows its design.
 */
export const HEADER_THEMES = [
  "puncher:items-start puncher:px-64 puncher:portrait:h-152 puncher:portrait:pt-44 puncher:landscape:h-128 puncher:landscape:pt-28",
  "library:items-start library:px-84 library:portrait:h-191 library:portrait:pt-34 library:landscape:h-140 library:landscape:pt-22",
  // acid-rave portrait: under the 64 ticker, the content runs from 92 to 178 as in the design, and the featured area starts at 200
  "acid:px-56 acid:portrait:h-136 acid:portrait:pb-22 acid:portrait:pt-28 acid:landscape:h-104",
].join(" ");

/** The TMU Libraries lock-up's size per theme; the lab's themes show the lab's lock-up instead. */
export const LOCKUP_THEMES = "puncher:hidden acid:hidden library:h-105 library:landscape:h-90";

/** The DME Lab's mark and name, where a theme's design puts it in place of the TMU Libraries lock-up. */
export const LabLockup = () => (
  <div className="hidden items-center gap-22 puncher:mt-8 puncher:flex acid:flex acid:gap-16">
    <RingMark version="lab" className="size-58 acid:size-56" />
    <div>
      <p className="fs-34 font-bold leading-[1.05] tracking-[-0.015em] acid:font-heading acid:fs-38 acid:font-extrabold acid:leading-[0.92] acid:tracking-[-0.035em]">DME Lab</p>
      <p className="mt-2 fs-22 text-ink-muted acid:mt-4 acid:whitespace-nowrap">Digital Media Experience · TMU Libraries</p>
    </div>
  </div>
);

/**
 * The acid rave theme's ticker: a lime band across the top with the sign's name scrolling through it. Decorative
 * (the page's heading says the same). It stands still with less motion.
 */
export const AcidTicker = () => (
  <div aria-hidden="true" className="h-64 shrink-0 overflow-hidden bd-b-4 border-surface bg-accent text-accent-ink landscape:h-56">
    <div className="flex w-max animate-marquee whitespace-nowrap font-display fs-30 leading-[calc(var(--u)*64)] uppercase motion-calm:animate-none landscape:leading-[calc(var(--u)*56)]">
      {[0, 1].map((half) => (
        <span key={half} className="block">
          {Array.from({ length: 6 }, () => "Workshops and events ✺ DME Lab ✺ ").join("").trimEnd()}{"\u00a0"}
        </span>
      ))}
    </div>
  </div>
);
