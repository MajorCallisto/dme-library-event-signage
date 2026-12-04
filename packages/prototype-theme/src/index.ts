/**
 * tmu-prototype-theme: theme ids and what each theme needs outside CSS (its browser theme colour, the fonts to
 * preload), plus the motion levels. The tokens themselves are in ../theme.css. No React components live here:
 * components stay in each project and read the role tokens.
 */
import { PALETTE } from "./palette";

export { PALETTE } from "./palette";

export interface ThemeMeta {
  /** the value of THEME and of <html data-theme> */
  id: string;
  name: string;
  description: string;
  /** the browser theme colour (<meta name="theme-color">), which cannot read a CSS variable */
  themeColor: string;
  /** font files (names in public/fonts, without the extension) this theme shows above the fold; preloaded */
  preload: readonly string[];
  /** where the look comes from */
  source: string;
  /** true when the theme may be shown publicly as it is; otherwise it needs brand approval first */
  approved: boolean;
}

export const THEMES = {
  "tmu-libraries": {
    id: "tmu-libraries",
    name: "TMU Libraries",
    description: "White ground, black rules, blue and gold colour fields, square corners, Replica Bold.",
    themeColor: PALETTE.tmuBlue,
    preload: ["ReplicaStd-Bold", "ReplicaStd-Regular"],
    source: "The TMU brand toolkit and the TMU Libraries lock-up",
    approved: true,
  },
  "dme-puncher": {
    id: "dme-puncher",
    name: "DME Puncher Card",
    description: "Cream ground, soft white panels with blue-tinted shadows, gold for the chosen item, rounded corners, condensed figures.",
    themeColor: PALETTE.cream,
    preload: ["ReplicaStd-Bold", "ReplicaStd-Regular", "PolarisCondensed-Heavy"],
    source: "The DME Puncher Card (Soft edition) and its digital sign design",
    approved: false,
  },
  library: {
    id: "library",
    name: "Library poster",
    description: "A grainy blue gradient under a white header with the TMU Libraries lock-up, white type and a light italic and bold headline.",
    themeColor: PALETTE.libraryBlue,
    preload: ["ReplicaStd-Bold", "ReplicaStd-Regular", "PolarisCondensed-Heavy", "Inter-LightItalic"],
    source: "The TMU Libraries poster and its digital sign design",
    approved: false,
  },
  "acid-rave": {
    id: "acid-rave",
    name: "Acid rave",
    description: "Near-black ground with drifting colour blobs, a scrolling ticker, a giant shaded date, tilted lime, pink, cyan and violet rows. Animated; experimental.",
    themeColor: PALETTE.acidBlack,
    preload: ["SpaceMono-Regular", "SpaceMono-Bold", "BricolageGrotesque-ExtraBold", "RubikMonoOne-Regular", "BungeeShade-Regular", "Bungee-Regular"],
    source: "The acid rave digital sign design",
    approved: false,
  },
} as const satisfies Record<string, ThemeMeta>;

export type ThemeId = keyof typeof THEMES;
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export const DEFAULT_THEME: ThemeId = "tmu-libraries";

export const isThemeId = (value: unknown): value is ThemeId => typeof value === "string" && Object.hasOwn(THEMES, value);

/**
 * A theme setting as written, checked against the known ids. Unset or empty gives the default quietly; an
 * unknown value gives the default and a message for the server log.
 */
export const resolveTheme = (value: string | undefined): { theme: ThemeId; problem: string | null } => {
  const v = value?.trim().toLowerCase() ?? "";
  if (!v) return { theme: DEFAULT_THEME, problem: null };
  if (isThemeId(v)) return { theme: v, problem: null };
  return { theme: DEFAULT_THEME, problem: `unknown theme "${value}"; using ${DEFAULT_THEME}. Known: ${THEME_IDS.join(", ")}` };
};

/**
 * How much the interface moves (<html data-motion>):
 *   full     everything, unless the device asks for reduced motion, which is then treated as reduced
 *   reduced  nothing slides, scales, sweeps or glides; new content fades in briefly; looping signals stop
 *   off      no animation or transition at all
 */
export const MOTION_LEVELS = ["full", "reduced", "off"] as const;
export type Motion = (typeof MOTION_LEVELS)[number];
export const DEFAULT_MOTION: Motion = "full";

export const isMotion = (value: unknown): value is Motion => typeof value === "string" && (MOTION_LEVELS as readonly string[]).includes(value);

export const resolveMotion = (value: string | undefined): { motion: Motion; problem: string | null } => {
  const v = value?.trim().toLowerCase() ?? "";
  if (!v) return { motion: DEFAULT_MOTION, problem: null };
  if (isMotion(v)) return { motion: v, problem: null };
  return { motion: DEFAULT_MOTION, problem: `unknown motion level "${value}"; using ${DEFAULT_MOTION}. Known: ${MOTION_LEVELS.join(", ")}` };
};
