/**
 * "Happening now", for an event that has started and not yet ended. In the default theme it is black on TMU Gold
 * (well above 4.5:1), so it stands apart from the blue "Featured" tag beside it; every theme keeps it gold. The dot
 * pings; the text does not. The ping stops with MOTION=reduced or off, or the device's reduced-motion setting.
 * Sizes are relative to the badge's own font size, so the sign (design pixels) and the phone page (rem) size it
 * with one text class each. Rounded to a pill in themes with round controls.
 */
export const LiveBadge = ({ className = "" }: { className?: string }) => (
  <span data-live className={`inline-flex items-center gap-[0.4em] rounded-control bg-live px-[0.35em] align-middle font-bold leading-snug text-live-ink puncher:px-[0.6em] ${className}`}>
    <span aria-hidden="true" className="relative flex size-[0.5em] shrink-0">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-live-dot opacity-75 motion-calm:hidden motion-calm:animate-none" />
      <span className="relative inline-flex size-full rounded-full bg-live-dot" />
    </span>
    Happening now
  </span>
);
