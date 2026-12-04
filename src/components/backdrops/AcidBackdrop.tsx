/**
 * The acid rave background, as in the design: three blurred colour blobs drifting slowly over the near-black
 * ground, under scanlines and a film grain. The design's values:
 *   violet  720 x 620 at (-260, 760), opacity 0.75, drifting over 18 s
 *   pink    720 x 720 at (600, 520), opacity 0.55, over 22 s, in reverse
 *   cyan    700 x 520 at (300, 1500), opacity 0.28, over 26 s
 *   each blurred by 90 px and drifting 80 left, 60 down and 15% larger at the middle of its cycle; scanlines of
 *   black at 18%, 2 px in every 5; grain of fractal noise, overlaid at 35%.
 * Built to be cheap on a signage player: each blob is an ellipse in its own small SVG, blurred by the same Gaussian
 * as the design's blur(90px) but drawn once, on a layer that the compositor then only moves (transform), so the blur
 * is never worked out again while it drifts. Each box is the ellipse plus three blur widths (270) on every side,
 * so nothing of the blur is cut off, and is placed as a share of the screen.
 * Seizure safety: the colour under any point changes slowly (each drift takes 18 to 26 seconds there and back),
 * nothing flashes and nothing cycles colour. With less motion the blobs drift a little over two minutes; with
 * MOTION=off nothing moves.
 */
const BLOBS = [
  {
    // (-260 - 270, 760 - 270), 720 + 540 x 620 + 540
    box: "left-[-49.07%] top-[25.52%] h-[60.42%] w-[116.67%] opacity-75 animate-[drift_18s_ease-in-out_infinite]",
    view: [1260, 1160],
    fill: "fill-tone-3",
  },
  {
    box: "left-[30.56%] top-[13.02%] h-[65.63%] w-[116.67%] opacity-55 animate-[drift_22s_ease-in-out_infinite_reverse]",
    view: [1260, 1260],
    fill: "fill-tone-1",
  },
  {
    box: "left-[2.78%] top-[64.06%] h-[55.21%] w-[114.81%] opacity-28 animate-[drift_26s_ease-in-out_infinite]",
    view: [1240, 1060],
    fill: "fill-tone-2",
  },
] as const;

export const AcidBackdrop = () => (
  <div aria-hidden="true" data-backdrop="acid-rave" className="pointer-events-none absolute inset-0 -z-1 overflow-hidden bg-surface">
    {BLOBS.map(({ box, view: [w, h], fill }, i) => (
      <svg key={fill} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={`absolute will-change-transform motion-calm:animate-drift-calm ${box}`}>
        <filter id={`acid-blob-${i}`} filterUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
          <feGaussianBlur stdDeviation="90" />
        </filter>
        <ellipse cx={w / 2} cy={h / 2} rx={w / 2 - 270} ry={h / 2 - 270} filter={`url(#acid-blob-${i})`} className={fill} />
      </svg>
    ))}
    <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,color-mix(in_srgb,var(--color-black)_18%,transparent)_0_calc(var(--u)*2),transparent_calc(var(--u)*2)_calc(var(--u)*5))]" />
    {/* the grain: the design's own noise (fractal, two octaves, grey), overlaid at 35% */}
    <div className="absolute inset-0 bg-[url(/themes/acid-grain.svg)] bg-size-[calc(var(--u)*240)] opacity-35 mix-blend-overlay" />
  </div>
);
