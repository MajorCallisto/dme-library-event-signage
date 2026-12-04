import { LAB_CREDIT } from "@/lib/brand";

/**
 * The DME wayfinding mark: two concentric circles, outer radius 100, disc radius 100/phi^2 (dme-ring-mark.svg in
 * the DME overview's wayfinding-mark assets). The theme picks the version: on a dark footer (tmu-libraries,
 * library) version 1, a TMU Gold ring round a TMU Blue disc, where the disc takes the footer's colour so it reads
 * as a gold ring (6.2:1 against TMU Blue), the same gold as the join code; on a light ground (dme-puncher)
 * version 9, a TMU Blue ring round a gold disc. Decorative: the text beside it says what it is.
 *
 * `version={1}` fixes version 1 wherever the mark is the signature rather than a credit (the puncher theme's
 * header). A mark's version is a brand rule, not a theme choice, so these are the one place a component names
 * palette colours.
 */
const MARK = {
  theme: { ring: "fill-mark-ring", disc: "fill-mark-disc" },
  1: { ring: "fill-tmu-gold", disc: "fill-tmu-blue" },
  // the lab's own lock-up: version 1, except in acid-rave, whose design recolours the mark in its own palette
  lab: { ring: "fill-tmu-gold acid:fill-mark-ring", disc: "fill-tmu-blue acid:fill-mark-disc" },
} as const;

export const RingMark = ({ className = "size-[1.1em]", version = "theme" }: { className?: string; version?: keyof typeof MARK }) => (
  <svg aria-hidden="true" viewBox="0 0 200 200" className={`shrink-0 ${className}`}>
    <circle cx="100" cy="100" r="100" className={MARK[version].ring} />
    <circle cx="100" cy="100" r="38.2" className={MARK[version].disc} />
  </svg>
);

/**
 * The lab's fine-print credit: its own centred line at the very bottom of the footer, below the footer's content
 * row. The footer is a column with symmetric side padding, so the line is centred on the screen. In the default
 * theme the text is 85% white on TMU Blue, about 6.5:1; every theme's footer-muted colour passes the contrast
 * check. The ring mark leads it.
 */
export const Credit = () => (
  <p className="mt-20 flex items-center justify-center gap-8 fs-18 leading-none text-footer-muted landscape:mt-12 editorial:gap-10 editorial:fs-20 puncher:portrait:mt-18 library:portrait:mt-22 acid:gap-10 acid:fs-24 acid:leading-[1.3] acid:portrait:mt-34 acid:landscape:mt-10 acid:landscape:fs-20">
    <RingMark className="size-[1.1em] editorial:size-[1.2em]" />
    <span>{LAB_CREDIT}</span>
  </p>
);
