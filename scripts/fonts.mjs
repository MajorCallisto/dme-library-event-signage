// Copy the fonts the themes use into public/fonts, where the build picks them up.
//
//   pnpm fonts            (then pnpm dev or pnpm build)
//
// Two folders outside this project, neither of them on the internet (nothing is downloaded):
//   FONTS_DIR        the shared TMU fonts folder, ../../source/assets/fonts by default: Replica Std and
//                    Polaris Condensed, licensed to TMU
//   THEME_FONTS_DIR  the theme designs' fonts folder, ../multiuserInformationBoard/docs/themes/fonts by default:
//                    Inter (SIL Open Font License), with its licence text in licenses/; also a second copy of
//                    Replica and Polaris under other names, used when the shared folder lacks them
// The names differ between the folders, so each file has a list of names to look for. The copies are ignored
// by git. Replica Std and Polaris Condensed are licensed fonts: a web font licence must be purchased before any
// production use (see README.md, "Before production"). Inter's licence text is copied beside it, as the OFL asks.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const shared = resolve(process.env.FONTS_DIR ?? join(root, "..", "..", "source", "assets", "fonts"));
const themed = resolve(process.env.THEME_FONTS_DIR ?? join(root, "..", "multiuserInformationBoard", "docs", "themes", "fonts"));
const target = join(root, "public", "fonts");

// the name in public/fonts (what packages/prototype-theme/fonts.mjs looks for) <- the names to look for, in order
const FILES = [
  { to: "ReplicaStd-Bold.woff", from: [[shared, "lineto-replica-bold.woff"], [themed, "Replica-Bold.woff"]], needed: true },
  { to: "ReplicaStd-Regular.woff", from: [[shared, "lineto-replica-regular.woff"], [themed, "Replica-Regular.woff"]], needed: true },
  { to: "PolarisCondensed-Heavy.woff2", from: [[shared, "PolarisCondensed-Heavy.woff2"], [themed, "PolarisCondensed-Heavy.woff2"]] },
  { to: "Inter-LightItalic.woff2", from: [[themed, "inter-latin-300-italic.woff2"]] },
  { to: "Inter-Regular.woff2", from: [[themed, "inter-latin-400-normal.woff2"]] },
  { to: "Inter-Bold.woff2", from: [[themed, "inter-latin-700-normal.woff2"]] },
  { to: "Inter-OFL.txt", from: [[themed, join("licenses", "inter-OFL.txt")]] },
  // acid-rave: all under the SIL Open Font License, each with its licence text
  { to: "BricolageGrotesque-Medium.woff2", from: [[themed, "bricolage-grotesque-latin-500-normal.woff2"]] },
  { to: "BricolageGrotesque-ExtraBold.woff2", from: [[themed, "bricolage-grotesque-latin-800-normal.woff2"]] },
  { to: "BricolageGrotesque-OFL.txt", from: [[themed, join("licenses", "bricolage-grotesque-OFL.txt")]] },
  { to: "Bungee-Regular.woff2", from: [[themed, "bungee-latin-400-normal.woff2"]] },
  { to: "Bungee-OFL.txt", from: [[themed, join("licenses", "bungee-OFL.txt")]] },
  { to: "BungeeShade-Regular.woff2", from: [[themed, "bungee-shade-latin-400-normal.woff2"]] },
  { to: "BungeeShade-OFL.txt", from: [[themed, join("licenses", "bungee-shade-OFL.txt")]] },
  { to: "RubikMonoOne-Regular.woff2", from: [[themed, "rubik-mono-one-latin-400-normal.woff2"]] },
  { to: "RubikMonoOne-OFL.txt", from: [[themed, join("licenses", "rubik-mono-one-OFL.txt")]] },
  { to: "SpaceMono-Regular.woff2", from: [[themed, "space-mono-latin-400-normal.woff2"]] },
  { to: "SpaceMono-Bold.woff2", from: [[themed, "space-mono-latin-700-normal.woff2"]] },
  { to: "SpaceMono-OFL.txt", from: [[themed, join("licenses", "space-mono-OFL.txt")]] },
];

if (!existsSync(shared) && !existsSync(themed)) {
  console.error(`Neither fonts folder was found:\n  ${shared}\n  ${themed}\nSet FONTS_DIR and THEME_FONTS_DIR. The sign uses Arial until the fonts are present.`);
  process.exit(1);
}
mkdirSync(target, { recursive: true });
let missing = 0;
for (const { to, from, needed } of FILES) {
  const found = from.map(([dir, name]) => join(dir, name)).find((file) => existsSync(file));
  if (!found) {
    console.error(`${needed ? "missing " : "skipped "} ${to} (looked for ${from.map(([, name]) => name).join(", ")})`);
    if (needed) missing++;
    continue;
  }
  copyFileSync(found, join(target, to));
  console.log(`copied   ${found} -> public/fonts/${to}`);
}
// an open licence font without its licence text may not be passed on
for (const [font, licence] of [["Inter-Regular.woff2", "Inter-OFL.txt"], ["BricolageGrotesque-ExtraBold.woff2", "BricolageGrotesque-OFL.txt"], ["Bungee-Regular.woff2", "Bungee-OFL.txt"], ["BungeeShade-Regular.woff2", "BungeeShade-OFL.txt"], ["RubikMonoOne-Regular.woff2", "RubikMonoOne-OFL.txt"], ["SpaceMono-Regular.woff2", "SpaceMono-OFL.txt"]]) {
  if (existsSync(join(target, font)) && !existsSync(join(target, licence))) {
    console.error(`${font} was copied without its licence text (${licence}); add it before sharing the build.`);
    missing++;
  }
}
console.log(missing ? "Some fonts are missing; those fall back to the next font in each theme's stack, Arial in the end." : "Done. Rebuild or restart the development server to pick them up.");
console.log("Reminder: Replica Std and Polaris Condensed need a web font licence before production use.");
process.exit(missing ? 1 : 0);
