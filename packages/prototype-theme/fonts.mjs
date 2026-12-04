// Font wiring for tmu-prototype-theme. Plain JavaScript, so next.config.ts, build scripts and the package's
// TypeScript can all use it.
//
// The package never contains font files. A project copies the files it may use into public/fonts (the
// signage does it with `pnpm fonts`), and at build time fontFaces() writes @font-face rules for only the
// files that are there, so a missing font falls back cleanly to the next name in the stack.
import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * @typedef {object} FontFile
 * @property {string} name      file name in public/fonts, without the extension
 * @property {string} family    CSS font-family the theme stacks name
 * @property {string} weight    CSS font-weight (a range for a single-weight file used at several weights)
 * @property {"normal" | "italic"} style
 * @property {"tmu" | "ofl"} licence  tmu: licensed to TMU, a web font licence is needed before production;
 *                                     ofl: SIL Open Font License, its text travels with the file
 */

/** @type {FontFile[]} */
export const FONT_FILES = [
  { name: "ReplicaStd-Light", family: "Replica Std", weight: "300", style: "normal", licence: "tmu" },
  { name: "ReplicaStd-Regular", family: "Replica Std", weight: "400", style: "normal", licence: "tmu" },
  { name: "ReplicaStd-Bold", family: "Replica Std", weight: "700", style: "normal", licence: "tmu" },
  // only the Heavy cut exists, so it serves every weight
  { name: "PolarisCondensed-Heavy", family: "Polaris Condensed", weight: "400 900", style: "normal", licence: "tmu" },
  { name: "Inter-LightItalic", family: "Inter", weight: "300", style: "italic", licence: "ofl" },
  { name: "Inter-Regular", family: "Inter", weight: "400", style: "normal", licence: "ofl" },
  { name: "Inter-Bold", family: "Inter", weight: "700", style: "normal", licence: "ofl" },
  // acid-rave (all SIL Open Font License)
  { name: "BricolageGrotesque-Medium", family: "Bricolage Grotesque", weight: "500", style: "normal", licence: "ofl" },
  { name: "BricolageGrotesque-ExtraBold", family: "Bricolage Grotesque", weight: "800", style: "normal", licence: "ofl" },
  { name: "Bungee-Regular", family: "Bungee", weight: "400", style: "normal", licence: "ofl" },
  { name: "BungeeShade-Regular", family: "Bungee Shade", weight: "400", style: "normal", licence: "ofl" },
  { name: "RubikMonoOne-Regular", family: "Rubik Mono One", weight: "400", style: "normal", licence: "ofl" },
  { name: "SpaceMono-Regular", family: "Space Mono", weight: "400", style: "normal", licence: "ofl" },
  { name: "SpaceMono-Bold", family: "Space Mono", weight: "700", style: "normal", licence: "ofl" },
];

const FORMATS = [
  { ext: "woff2", format: "woff2" },
  { ext: "woff", format: "woff" },
  { ext: "otf", format: "opentype" },
  { ext: "ttf", format: "truetype" },
];

/**
 * @font-face rules for the font files present in `dir` (a project's public/fonts), served from `urlBase`,
 * and the list of files found, such as "ReplicaStd-Bold.woff", for preloading.
 * @param {{ dir: string, urlBase?: string }} options
 * @returns {{ css: string, files: string[] }}
 */
export const fontFaces = ({ dir, urlBase = "/fonts" }) => {
  const files = [];
  const css = FONT_FILES.map(({ name, family, weight, style }) => {
    const found = FORMATS.find(({ ext }) => existsSync(join(dir, `${name}.${ext}`)));
    if (!found) return "";
    files.push(`${name}.${found.ext}`);
    return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};font-display:swap;src:url("${urlBase}/${name}.${found.ext}") format("${found.format}")}`;
  }).join("");
  return { css, files };
};
