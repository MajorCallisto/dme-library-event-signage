// WCAG contrast of every theme's text roles, measured in Chrome from the stylesheet the app actually serves.
//
//   node scripts/contrast.mjs [baseUrl]        (a running server: pnpm dev, or pnpm build then pnpm start)
//
// The pairs (a text role over a stack of background roles) are in packages/prototype-theme/contrast-pairs.json.
// The themes are found in the stylesheet itself (every [data-theme="..."] block, plus the default), so a new
// theme is checked without changing this file. Each colour is resolved by the browser (var(), color-mix() and
// all) and painted onto a one-pixel canvas, layer over layer, so translucent backgrounds and text are blended
// exactly as on screen; the result is read back and the WCAG 2 ratio worked out. Body text needs 4.5:1 and
// large text 3:1. Exits with 1 if any pair falls short. The smoke test runs the same check (scripts/smoke.mjs).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PAIRS = JSON.parse(readFileSync(join(root, "packages", "prototype-theme", "contrast-pairs.json"), "utf8")).pairs;
export const MINIMUM = { body: 4.5, large: 3 };

/** The theme ids the page's stylesheet defines: the default (no attribute needed) and every [data-theme="..."] block. */
export const themeIds = (page) =>
  page.evaluate(() => {
    const ids = new Set(["tmu-libraries"]);
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.selectorText) for (const m of rule.selectorText.matchAll(/\[data-theme="([a-z0-9-]+)"\]/g)) ids.add(m[1]);
        if (rule.cssRules) walk(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch {
        // a stylesheet from another site cannot be read; the app has none
      }
    }
    return [...ids];
  });

/** Contrast of every pair in every theme, measured in `page` (any page of the app). */
export const measureContrast = async (page) => {
  const themes = await themeIds(page);
  return page.evaluate(
    (pairs, themes, minimum) => {
      const html = document.documentElement;
      const before = html.getAttribute("data-theme");
      const probe = document.createElement("span");
      document.body.append(probe);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const role = (name) => {
        probe.style.color = `var(--color-${name})`;
        return getComputedStyle(probe).color;
      };
      const paint = (colour) => {
        ctx.fillStyle = colour;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      };
      const channel = (v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      const hex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
      const out = [];
      for (const theme of themes) {
        html.setAttribute("data-theme", theme);
        for (const pair of pairs) {
          ctx.globalCompositeOperation = "source-over";
          ctx.clearRect(0, 0, 1, 1);
          // under everything, the opaque page ground, so a stack that starts with a clear layer still ends opaque
          paint(role("surface"));
          let bg = [0, 0, 0];
          for (const layer of pair.layers) bg = paint(role(layer));
          const fg = paint(role(pair.text));
          const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
          const ratio = (hi + 0.05) / (lo + 0.05);
          out.push({ theme, pair: pair.name, text: pair.text, over: pair.layers.join(" > "), fg: hex(fg), bg: hex(bg), ratio: Math.round(ratio * 100) / 100, needs: minimum[pair.size], ok: ratio >= minimum[pair.size] });
        }
      }
      probe.remove();
      if (before === null) html.removeAttribute("data-theme");
      else html.setAttribute("data-theme", before);
      return out;
    },
    PAIRS,
    themes,
    MINIMUM,
  );
};

/** One line per theme: the lowest ratio and any pair below its minimum. */
export const summarise = (results) =>
  [...new Set(results.map((r) => r.theme))].map((theme) => {
    const mine = results.filter((r) => r.theme === theme);
    const lowest = mine.reduce((a, b) => (b.ratio < a.ratio ? b : a));
    const failed = mine.filter((r) => !r.ok);
    return { theme, ok: failed.length === 0, lowest, failed };
  });

// run directly: node scripts/contrast.mjs [baseUrl]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { default: puppeteer } = await import("puppeteer-core");
  const base = process.argv[2] ?? "http://localhost:3200";
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new" });
  let failed = 0;
  try {
    const page = await browser.newPage();
    await page.goto(`${base}/join`, { waitUntil: "domcontentloaded" });
    const results = await measureContrast(page);
    for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.theme.padEnd(14)} ${r.pair.padEnd(36)} ${r.fg} on ${r.bg}  ${r.ratio.toFixed(2)}:1 (needs ${r.needs})`);
    for (const s of summarise(results)) console.log(`\n${s.theme}: lowest ${s.lowest.ratio.toFixed(2)}:1 (${s.lowest.pair}), ${s.failed.length} below the minimum`);
    failed = results.filter((r) => !r.ok).length;
  } finally {
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
}
