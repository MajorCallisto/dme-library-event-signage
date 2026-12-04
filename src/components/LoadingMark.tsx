/**
 * The loading indicator: the DME wayfinding mark (a ring round a disc, as in Credit.tsx) with a gap in its ring,
 * turning. Pure SVG and CSS, so it shows on first paint with no script and no web font. It appears only after
 * 150 ms, so a fast load never flashes it. With less motion it pulses slowly instead of turning (opacity only);
 * with MOTION=off it stands still. Colours follow the theme: the ring in the primary colour and the disc in the
 * accent colour (TMU Blue round gold on light grounds, white round gold in the library theme), and in acid-rave
 * the mark's own lime and pink. On a primary-coloured button (`on="primary"`) it is drawn in the button's text
 * colour. Decorative: whoever shows it says "Loading" (or "Connecting") in words.
 */
const COLOURS = {
  ground: { ring: "stroke-primary acid:stroke-mark-ring", disc: "fill-accent acid:fill-mark-disc" },
  primary: { ring: "stroke-primary-ink", disc: "fill-primary-ink" },
} as const;

export const LoadingMark = ({ className = "", on = "ground" }: { className?: string; on?: keyof typeof COLOURS }) => (
  <span aria-hidden="true" className={`block animate-loading-in ${className}`}>
    <svg viewBox="0 0 200 200" className="block size-full animate-loading-turn motion-calm:animate-loading-pulse">
      {/* the ring, 38 wide from radius 62 to 100, with a quarter of it left open */}
      <circle cx="100" cy="100" r="81" fill="none" strokeWidth="38" strokeDasharray="382 127" className={COLOURS[on].ring} />
      <circle cx="100" cy="100" r="38.2" className={COLOURS[on].disc} />
    </svg>
  </span>
);
