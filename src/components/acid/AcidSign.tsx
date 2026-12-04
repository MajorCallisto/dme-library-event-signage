"use client";
import { useRef, type CSSProperties } from "react";
import type { LibraryEvent } from "@/lib/types";
import { eventParts, seatsText, shortUrl, timeRange } from "@/lib/format";
import { Qr } from "../Qr";
import { LiveBadge } from "../LiveBadge";
import { useFitTitle } from "../fit";
import { RowTap, SignUpTap } from "../touch";

/*
 * The acid rave theme's featured area, rows and connector. They take the same props as the shared Featured and
 * Row (Screen.tsx) and share every piece of data, state and measuring with them; only the drawing differs.
 *
 * The design (docs/design/themes/3-acid-rave/digital-sign.html) is the specification: positions, sizes, type and
 * effects are its values, in design pixels. Text sits straight on the background, as in the design, with no
 * panels behind it.
 *
 * Everything that moves here moves slowly and stops with less motion (motion-calm:): the date ring turns once in
 * 22 seconds, the starburst behind the QR code once in 40, the title's colour split jumps twice in one 600 ms burst
 * every five seconds, and the connector's zigzag flicks from side to side, resting 0.7 seconds between, while its glow eases
 * between full and 70% every three. Nothing flashes.
 */

interface Props {
  event: LibraryEvent;
  live: boolean;
  auto: boolean;
  carouselSeconds: number;
  theme: string;
  /** touchscreen only: the QR code and its label become a button that opens the sign-up sheet */
  onSignUp?: () => void;
}

/** The starburst behind the sign-up code: 32 points around a 370 square, as in the design. */
const STAR = Array.from({ length: 32 }, (_, i) => {
  const r = i % 2 ? 148 : 185;
  const a = (i / 32) * Math.PI * 2;
  return `${(185 + r * Math.cos(a)).toFixed(1)},${(185 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

/**
 * The featured event, laid out as in the design on a 1080 x 890 design-pixel area: a giant shaded day number,
 * a ring with the date turning top right, the event's image as a tilted sticker, the facts, then the title in
 * lime across the width, the description, the address and countdown, and the QR code on a starburst. The day and
 * the starburst take the selected row's colour (--acid-accent, set on the sign); pink, as designed, otherwise.
 * Landscape shows the same area at 78%, in the left column; on screens near square (acid-squat:, 0.9 to 1.4 wide
 * for each unit of height) it is centred in its taller column, and the rows, which are taller there too, let their
 * titles run to two lines. The title steps
 * down in size until it fits two or three lines (useFitTitle).
 */
export const AcidFeatured = ({ event: e, live, auto, carouselSeconds, theme, onSignUp }: Props) => {
  const title = useRef<HTMLHeadingElement>(null);
  useFitTitle(title, `${e.id}|${e.title}|${live}|${theme}`);
  const p = eventParts(e.start);
  const ring = `${p.weekday} ✺ ${p.month} ${p.day} ✺ ${p.clock} ✺ `.toUpperCase();
  return (
    <section data-featured aria-label="Featured event" className="relative shrink-0 portrait:h-890 landscape:h-694 landscape:w-842 landscape:self-start acid-squat:self-center">
      <div className="absolute left-0 top-0 h-890 w-1080 origin-top-left landscape:scale-[0.78]">
        <div key={e.id} className="relative size-full animate-feature-in motion-calm:animate-fade-in">
          <p className="sr-only">{`${p.weekday}, ${p.month} ${p.day}`}</p>
          {/* the day, huge and tilted (two digits step down so they stay clear of the ring), in the selected row's colour */}
          <p aria-hidden="true" className={`absolute -top-30 left-24 origin-top-left -rotate-7 font-shade leading-none text-[color:var(--acid-accent,var(--color-tone-1))] ${p.day > 9 ? "fs-400" : "fs-520"}`}>
            {p.day}
          </p>
          {/* where the connector leaves the date, as in the design: its middle is 360 design pixels down */}
          <span aria-hidden="true" data-date className="absolute left-0 top-340 h-40 w-1" />
          <div aria-hidden="true" className="absolute -top-14 right-40 size-252">
            <svg viewBox="0 0 300 300" className="size-full animate-spin-slow motion-calm:animate-none">
              <defs>
                <path id={`ring-${e.id}`} d="M150 150 m-118 0 a118 118 0 1 1 236 0 a118 118 0 1 1 -236 0" />
              </defs>
              <circle cx="150" cy="150" r="148" className="fill-tone-3" />
              <circle cx="150" cy="150" r="92" fill="none" strokeWidth="3" strokeDasharray="4 10" className="stroke-ink-hot" />
              <text fontSize="22" letterSpacing="1.5" textLength="738" lengthAdjust="spacing" className="fill-tone-3-ink font-display">
                <textPath href={`#ring-${e.id}`}>{ring}</textPath>
              </text>
            </svg>
          </div>
          {/* the event's own image from LibCal, as a tilted sticker; decorative, as on the other themes */}
          {e.image && (
            <div className="absolute left-310 top-30 flex size-138 rotate-12 items-center justify-center bd-5 border-qr-frame bg-image-tile shadow-[calc(var(--u)*8)_calc(var(--u)*8)_0_var(--color-tone-2)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.image} alt={e.imageAlt} className="size-110 object-contain" />
            </div>
          )}
          {/* The day reaches under the first lines here (a little for one digit, more for two), and in lime or cyan
              behind white or lime text there would be almost no contrast, so the lines have a thin outline in the
              ground colour, drawn under the letters: it shows only where the day is behind them. */}
          <div data-facts className="absolute left-430 top-236 w-600 [-webkit-text-stroke:calc(var(--u)*6)_var(--color-surface)] [paint-order:stroke_fill]">
            <p className="truncate fs-34 font-bold text-ink-hot">{timeRange(e)}</p>
            <p className="truncate fs-31">{e.online ? "Online" : e.location}</p>
            <p className="truncate fs-31">{seatsText(e)}</p>
            <p className="mt-12 truncate fs-26 tracking-[-0.035em]">{e.presenter ? `With ${e.presenter}` : " "}</p>
          </div>
          {/* The title sits on the bottom of its box, which ends where the design's one line does (584): one line
              at full size, or up to three smaller ones. */}
          <div className="absolute left-50 right-50 top-394 flex h-190 flex-col items-start justify-end">
            {live && <LiveBadge className="mb-12 fs-26 ring-3 ring-ink-hot" />}
            <h2
              ref={title}
              className={`line-clamp-3 animate-glitch font-heading font-extrabold leading-[0.92] tracking-[-0.035em] text-ink-hot text-[length:calc(var(--u)*132*var(--fit,1))] [text-shadow:calc(var(--u)*6)_calc(var(--u)*6)_0_var(--color-tone-1),calc(var(--u)*-6)_calc(var(--u)*-4)_0_var(--color-tone-2)] motion-calm:animate-none ${live ? "max-h-140" : "max-h-190"}`}
            >
              {e.title}
            </h2>
          </div>
          <div className="absolute left-56 top-628 w-620">
            <p className="line-clamp-4 h-151 fs-26 leading-[1.45]">{e.description}</p>
            <div className="mt-29 h-10 overflow-hidden rounded-full bg-progress-track">
              {/* dynamic-style: the duration comes from the CAROUSEL_SECONDS setting */}
              {auto && (
                <span
                  aria-hidden="true"
                  className="block h-full origin-left animate-countdown bg-linear-to-r from-tone-1 to-progress shadow-[0_0_calc(var(--u)*20)_var(--color-progress)] motion-calm:animate-none"
                  style={{ animationDuration: `${carouselSeconds}s` }}
                />
              )}
            </div>
            <p className="mt-12 truncate fs-24 font-bold tracking-[-0.03em] text-url-ink">{shortUrl(e.url)}</p>
          </div>
          <div className="absolute left-690 top-596 size-370 animate-qr-in motion-calm:animate-fade-in">
            <svg aria-hidden="true" viewBox="0 0 370 370" className="absolute inset-0 size-full animate-spin-slower motion-calm:animate-none">
              <polygon points={STAR} className="fill-[color:var(--acid-accent,var(--color-tone-1))]" />
            </svg>
            <div className="absolute left-75 top-58 w-220 bd-6 border-qr-frame bg-qr-light">
              <Qr value={e.url} label={`QR code to sign up for ${e.title}`} className="m-12 size-184" />
              <p className="flex h-48 items-center justify-center bg-inverse font-display fs-22 uppercase text-inverse-ink">{e.registration ? "Sign up" : "Details"}</p>
              {onSignUp && <SignUpTap event={e} onOpen={onSignUp} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/**
 * Row colours by place in the list: lime, pink, cyan and violet in turn. A row keeps its colour when it is
 * selected; --row-tone carries it for the selected row's ring and glow.
 */
const TONE = [
  "bg-tone-0 text-tone-0-ink [--row-tone:var(--color-tone-0)]",
  "bg-tone-1 text-tone-1-ink [--row-tone:var(--color-tone-1)]",
  "bg-tone-2 text-tone-2-ink [--row-tone:var(--color-tone-2)]",
  "bg-tone-3 text-tone-3-ink [--row-tone:var(--color-tone-3)]",
] as const;

/**
 * The accent of the sign (set on <main>, by the selected row's place in the list): the selected row's own colour,
 * which the giant day, the starburst behind the QR code and the connector take. With no row selected they keep the
 * design's colours (each use names its own fallback).
 */
const ACCENT = ["[--acid-accent:var(--color-tone-0)]", "[--acid-accent:var(--color-tone-1)]", "[--acid-accent:var(--color-tone-2)]", "[--acid-accent:var(--color-tone-3)]"] as const;
export const acidAccent = (selectedIndex: number) => (selectedIndex < 0 ? "" : ACCENT[selectedIndex % 4]);

/**
 * One of the four rows: a coloured band 96 design pixels high (portrait), tilted two degrees, alternately up and
 * down, with the day in Bungee and the weekday and month stacked beside it. The selected row keeps its colour and,
 * as in the design, has no border but a ring (a gap in the ground colour, then a ring and a glow in its own colour);
 * the others have a black border. "Featured" is said to screen readers. As in the design the title keeps to one line
 * with an ellipsis, and the meta line runs on to the screen's edge (in landscape, where the rows stop short of the
 * edge, it ends with an ellipsis too).
 */
export const AcidRow = ({ event: e, active, live, index, onPick }: { event: LibraryEvent; active: boolean; live: boolean; index: number; onPick?: (id: string) => void }) => {
  const p = eventParts(e.start);
  return (
    <li
      data-row={e.id}
      aria-current={active}
      className={`relative flex min-h-0 flex-1 items-center gap-26 pl-30 pr-40 portrait:h-96 portrait:flex-none ${TONE[index % 4]} ${index % 2 ? "skew-y-2" : "-skew-y-2"} ${active ? "shadow-[0_0_0_calc(var(--u)*5)_var(--color-surface),0_0_0_calc(var(--u)*10)_var(--row-tone),0_0_calc(var(--u)*40)_var(--row-tone)]" : "bd-4 border-surface"}`}
    >
      <div className="flex w-196 shrink-0 items-center gap-10">
        <span className="sr-only">{`${p.weekday}, ${p.month} ${p.day}`}</span>
        <span aria-hidden="true" className="font-numeral fs-66 leading-none">
          {p.day}
        </span>
        <span aria-hidden="true" className="font-display fs-22 leading-[1.15] uppercase">
          {p.weekdayShort}
          <br />
          {p.monthShort}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-heading fs-36 font-extrabold leading-[0.92] tracking-[-0.02em] acid-squat:line-clamp-2 acid-squat:whitespace-normal">{e.title}</h3>
        <p className="mt-4 whitespace-nowrap fs-24 font-bold tracking-[-0.055em] landscape:truncate">
          {active && <span className="sr-only">Featured. </span>}
          {live && <LiveBadge className="mr-10" />}
          {p.clock} / {e.online ? "Online" : e.location} / {seatsText(e)}
        </p>
      </div>
      {onPick && <RowTap event={e} active={active} onPick={onPick} />}
    </li>
  );
};

/**
 * The connector's path as SVG points: from the featured date, a zigzag down (or across) the run, then to the row.
 * As in the design (40,560 ... 42,1232 66,1232 round a run at x 34): the first point is 6 design pixels right of
 * the run, the corners swing 14 to either side, starting to the left, and the last is 8 right before the arm to
 * the row. `side` -1 mirrors the corners (left becomes right), keeping both ends where they are.
 */
export const boltPoints = (l: { lineX: number; cardX: number; row: { left: number }; unit: number }, from: number, to: number, side: 1 | -1 = 1) => {
  const u = l.unit;
  const steps = Math.max(2, Math.round(Math.abs(to - from) / (80 * u)));
  const points: string[] = [];
  // a card that does not reach the screen's edge (landscape) is joined by an arm from its side;
  // otherwise (portrait) a short arm into the date, ending where the arm into the row does
  points.push(l.cardX > 1 ? `${l.cardX},${from}` : `${l.row.left},${from}`);
  for (let i = 0; i <= steps; i++) {
    const swing = i === 0 ? 6 * u : i === steps ? 8 * u : (i % 2 ? -14 : 14) * u * side;
    points.push(`${(l.lineX + swing).toFixed(1)},${(from + ((to - from) * i) / steps).toFixed(1)}`);
  }
  points.push(`${l.row.left},${to}`);
  return points.join(" ");
};

/** SVG points as a path, so the CSS d property can animate between two of them */
const pathOf = (points: string) => `path("M${points.split(" ").join(" L")}")`;

/**
 * The connector, as in the design: an 8 design-pixel zigzag in the selected row's colour (--acid-accent; lime
 * otherwise), crossfading to a new row's colour over 300 ms, with a two-step glow (drop shadows of 8 and 18),
 * easing between full and 70% every three seconds. The corners flick over to the other side and back with a short
 * rest between, a 1.6-second cycle (the path's d property is animated between the zigzag and its mirror image, in
 * CSS, so the motion settings stop it like any other animation): a 12-second cycle with less motion, and not at
 * all with MOTION=off.
 */
export const AcidBolt = ({ points, mirrored, thick }: { points: string; mirrored: string; thick: number }) => (
  <svg aria-hidden="true" data-line="bolt" data-points={points} className="pointer-events-none absolute inset-0 z-20 size-full animate-pulse-glow overflow-visible motion-calm:animate-none">
    {/* dynamic-style: the two zigzags come from the measured positions of the date and the selected row */}
    <path
      style={{ "--bolt-a": pathOf(points), "--bolt-b": pathOf(mirrored) } as CSSProperties}
      fill="none"
      strokeLinejoin="miter"
      strokeWidth={thick}
      className="animate-bolt-flip stroke-[color:var(--acid-accent,var(--color-connector))] transition-[stroke,filter] duration-300 [d:var(--bolt-a)] [filter:drop-shadow(0_0_calc(var(--u)*8)_var(--acid-accent,var(--color-connector)))_drop-shadow(0_0_calc(var(--u)*18)_var(--acid-accent,var(--color-connector)))] motion-calm:animate-bolt-flip-calm"
    />
  </svg>
);
