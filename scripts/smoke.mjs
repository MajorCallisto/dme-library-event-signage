// End-to-end check: the sign in Chrome at several display sizes, and one real phone page that joins and drives it.
//
//   PUBLIC_URL=http://events-signage.test pnpm dev      (or pnpm build, then the same setting with pnpm start)
//   node scripts/smoke.mjs [baseUrl] [outDir]
//
// The server under test needs a public address (PUBLIC_URL) that is not a local one, as a real sign does;
// the name need not resolve, because the test only reads the QR code's address. To also check the footer
// of a sign with no public address (its QR code leads to the events calendar instead), start a second
// server on this machine with PUBLIC_URL unset and pass its address as SMOKE_NO_PUBLIC_URL, for example
// http://localhost:3211.
//
// No request may reach Google. By default the test also checks that neither the sign nor the phone page asks
// any Google host for anything. To check the optional usage statistics (Google Analytics on the phone page),
// start the server with a made-up id and set SMOKE_GA=1:
//
//   GA_MEASUREMENT_ID=G-TEST123 PUBLIC_URL=http://events-signage.test pnpm start
//   SMOKE_GA=1 node scripts/smoke.mjs
//
// Every request to a Google host is answered here with an empty response, and Chrome is also told that those
// hosts do not exist, so nothing is ever sent to Google. The events are read from the page's own queue
// (window.dataLayer), which holds exactly what the Google script would send.
//
// Touch. When the server runs with TOUCH=1, the test taps a row on the sign (the event is featured there, the control
// route reports it and a phone that joins sees it) and the Sign up tile (the sign-up sheet opens with a QR code for
// the event's LibCal registration and closes with Done). Without TOUCH, it checks that the sign draws nothing
// tappable and that the route refuses the sign's "touch" request.
//
// Themes. Every run checks that the pages carry the server's THEME and MOTION (<html data-theme> and
// data-motion, matching what /api/control reports), that a theme header sent by a browser is ignored, and the
// contrast of every theme's text (scripts/contrast.mjs). To screenshot each theme in portrait and landscape
// (theme-<id>-portrait.png and theme-<id>-landscape.png), start the server with THEME_PREVIEW=1 and set
// SMOKE_THEME_PREVIEW=1; without it, the test checks instead that ?theme= is ignored. The second server
// (SMOKE_NO_PUBLIC_URL) is expected to run without THEME_PREVIEW; start it with MOTION=off as well and the test
// checks that nothing moves there and saves motion-off-portrait.png:
//
//   THEME_PREVIEW=1 PUBLIC_URL=http://events-signage.test pnpm start            (port 3200)
//   MOTION=off NEXT_DIST_DIR=... pnpm exec next start -p 3211                    (no PUBLIC_URL, no THEME_PREVIEW)
//   SMOKE_THEME_PREVIEW=1 SMOKE_NO_PUBLIC_URL=http://localhost:3211 node scripts/smoke.mjs
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { measureContrast, summarise, themeIds } from "./contrast.mjs";

const base = process.argv[2] ?? "http://localhost:3200";
const out = process.argv[3] ?? "smoke-out";
const chrome = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const code = (process.env.NEXT_PUBLIC_JOIN_CODE ?? "TMULIB").toUpperCase();
// the calendar the footer and error pages should offer: the server's CALENDAR_URL, or the default
const calendar = process.env.CALENDAR_URL || "https://calendar.library.torontomu.ca/calendar/events";
const gaRun = process.env.SMOKE_GA === "1";
const previewRun = process.env.SMOKE_THEME_PREVIEW === "1";
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** True for any Google host: analytics, the tag manager, google.com and its country domains, and ad hosts. */
const isGoogle = (url) => {
  try {
    return /(^|\.)(google(-analytics)?\.[a-z.]+|googletagmanager\.com|doubleclick\.net|gstatic\.com)$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
};
/** Every request a page made to a Google host, with the page it came from. None of them left this machine. */
const googleRequests = [];
// A safety net under the interception below: Chrome treats these hosts as unknown, so nothing can reach them.
const NO_GOOGLE = ["*.google-analytics.com", "*.analytics.google.com", "*.googletagmanager.com", "*.google.com", "*.doubleclick.net"].map((h) => `MAP ${h} ~NOTFOUND`).join(", ");

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
};

/** Layout facts measured in the page: does it fill the display, is anything cut off, is the line joined up. */
const layout = (page) =>
  page.evaluate(() => {
    const main = document.querySelector("main").getBoundingClientRect();
    const footer = document.querySelector("footer").getBoundingClientRect();
    const rows = [...document.querySelectorAll("[data-row]")];
    const featured = document.querySelector("[data-featured]");
    const card = featured.getBoundingClientRect();
    // the line leaves the card's middle, or in the lab's themes its date block's (--connector-at-date-n: 1)
    const atDate = getComputedStyle(document.querySelector("main")).getPropertyValue("--connector-at-date-n").trim() === "1";
    const anchor = (atDate && featured.querySelector("[data-date]")) || featured;
    const active = document.querySelector('[data-row][aria-current="true"]').getBoundingClientRect();
    const band = document.querySelector("[data-band]").getBoundingClientRect();
    const mid = (r) => r.top + r.height / 2;
    // each theme draws the line one way or the other; the other set is in the page but not displayed
    const shown = (name) => [...document.querySelectorAll(`[data-line="${name}"]`)].find((el) => el.getBoundingClientRect().width > 0);
    const line = (name) => shown(name).getBoundingClientRect();
    // an elbow's horizontal arm is its top or bottom border; the middle of that border is where the line runs
    const arm = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      const top = parseFloat(s.borderTopWidth);
      return top ? r.top + top / 2 : r.bottom - parseFloat(s.borderBottomWidth) / 2;
    };
    // text that does not fit its own box vertically (ellipsis shortening is deliberate and not counted)
    const clipped = [...document.querySelectorAll("main h1, main h2, main h3, main p, main li")]
      // decorative text (aria-hidden, such as a scrolling ticker) and text for screen readers only are not "cut off"
      .filter((el) => !el.closest('[aria-hidden="true"]'))
      // a list whose design runs its rows off the screen's edge (acid-rave) says so; their text is cut short on purpose
      .filter((el) => !el.closest("[data-bleed]"))
      .filter((el) => {
        for (let p = el; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).clipPath !== "none") return false;
        const r = el.getBoundingClientRect();
        return r.bottom > main.bottom + 1 || r.right > main.right + 1 || r.top < main.top - 1;
      })
      .map((el) => el.textContent.slice(0, 30));
    const inside = rows.every((li) => [...li.querySelectorAll("h3, p")].every((el) => el.getBoundingClientRect().bottom <= li.getBoundingClientRect().bottom + 1));
    return {
      fills: Math.abs(main.width - innerWidth) < 1 && Math.abs(main.height - innerHeight) < 1 && Math.abs(footer.bottom - innerHeight) < 1,
      rows: rows.length,
      // a tilted row (acid-rave) is measured by its own box: its low corner dips a little further, as in the design
      rowsAboveFooter: rows.every((li) => {
        const r = li.getBoundingClientRect();
        const tilt = Math.abs(new DOMMatrix(getComputedStyle(li).transform).b) * (r.width / 2);
        return r.bottom - tilt <= footer.top + 1;
      }),
      rowTextInside: inside,
      clipped,
      cardInside: card.bottom <= footer.top + 1 && card.right <= main.right + 1,
      bandOnRow: Math.abs(band.top - active.top) < 2 && Math.abs(band.height - active.height) < 2,
      lineJoined: (() => {
        const from = mid(anchor.getBoundingClientRect());
        if (shown("card")) return Math.abs(mid(line("card")) - from) < 2 && Math.abs(mid(line("row")) - mid(active)) < 2;
        // acid-rave's bolt: an SVG polyline from the date's middle to the row's left edge, at the row's middle
        const bolt = document.querySelector('[data-line="bolt"]');
        if (bolt) {
          const points = bolt.dataset.points.split(" ").map((p) => p.split(",").map(Number));
          const [, y0] = points[0];
          const [x1, y1] = points[points.length - 1];
          return Math.abs(y0 - from) < 2 && Math.abs(y1 - mid(active)) < 2 && Math.abs(x1 - active.left) < 2;
        }
        return !!shown("card-elbow") && !!shown("row-elbow") && Math.abs(arm(shown("card-elbow")) - from) < 2 && Math.abs(arm(shown("row-elbow")) - mid(active)) < 2;
      })(),
      theme: document.documentElement.dataset.theme,
      bandEdge: getComputedStyle(document.querySelector("[data-band]")).borderLeftColor,
      scroll: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
    };
  });

const browser = await puppeteer.launch({ executablePath: chrome, headless: "new", args: ["--hide-scrollbars", `--host-resolver-rules=${NO_GOOGLE}`] });

/**
 * Watch every request a page makes. A request to a Google host is recorded under `label` and answered here
 * with an empty 204, so it never leaves this machine. Any other request gets the reply `answer` gives for its
 * address: "abort", a JSON body, or nothing to let it through to the server.
 */
const intercept = async (page, label, answer = () => null) => {
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    if (r.isInterceptResolutionHandled()) return;
    if (isGoogle(r.url())) {
      googleRequests.push({ label, url: r.url(), body: r.postData() ?? "" });
      void r.respond({ status: 204, body: "" });
      return;
    }
    const reply = answer(new URL(r.url()));
    if (reply === "abort") void r.abort();
    else if (reply) void r.respond({ status: 200, contentType: "application/json", body: JSON.stringify(reply) });
    else void r.continue();
  });
};

/** What the phone page queued for Google Analytics: each gtag call as an array, such as ["event", name, params]. */
const queued = (page) => page.evaluate(() => (window.dataLayer ?? []).map((args) => JSON.parse(JSON.stringify(Array.from(args)))));

try {
  // the security policy of each page, as the server sends it
  const policy = async (path) => (await fetch(`${base}${path}`)).headers.get("content-security-policy") ?? "";
  const signPolicy = await policy("/");
  const phonePolicy = await policy(`/join?code=${code}`);
  const GA_SOURCES = ["https://www.googletagmanager.com", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"];
  if (gaRun) {
    const directive = (name) => phonePolicy.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";
    check(
      "with analytics on, the phone page's policy allows the Google Analytics hosts, once",
      directive("script-src").includes(GA_SOURCES[0]) && GA_SOURCES.slice(1).every((h) => directive("connect-src").includes(h)) && phonePolicy.split("default-src").length === 2,
      phonePolicy,
    );
    check("with analytics on, the sign's policy names no Google host", !!signPolicy && !/google/i.test(signPolicy), signPolicy);
  } else {
    check("the phone page has the sign's security policy, with no Google host", !!signPolicy && phonePolicy === signPolicy && !/google/i.test(signPolicy), phonePolicy);
  }

  const screen = await browser.newPage();
  await intercept(screen, "sign");
  const errors = [];
  screen.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await screen.setViewport({ width: 1080, height: 1920 });
  await screen.goto(base, { waitUntil: "networkidle2" });
  // connected when the footer offers phone browsing; other phones may already be on this sign
  await screen.waitForFunction(() => document.querySelector("footer")?.dataset.footer === "phone" && /Browse on your phone/.test(document.body.innerText), { timeout: 20000 });
  const browsing = () => screen.evaluate(() => Number(document.body.innerText.match(/(\d+) (?:person is|people are) browsing now/)?.[1] ?? 0));
  const before = await browsing();
  check("sign reaches the control route", true);
  const featured = () => screen.evaluate(() => document.querySelector("article h2")?.textContent ?? "");
  const first = await featured();
  check("a featured event is shown", first.length > 0, first);
  check("featured event shows its sign-up address", await screen.evaluate(() => /calendar\.library\.torontomu\.ca\/event\/\d+/.test(document.querySelector("article")?.innerText ?? "")));
  check("QR codes are drawn for the featured event and the phone link", (await screen.evaluate(() => document.querySelectorAll('[role="img"] svg').length)) === 2);
  const joinUrl = await screen.evaluate(() => document.querySelector("footer")?.dataset.joinUrl ?? "");
  check(
    "the phone link uses the public address, not a local one",
    /^https?:\/\//.test(joinUrl) && !/^https?:\/\/(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(joinUrl) && joinUrl.endsWith(`/join?code=${code}`),
    joinUrl || "no phone link: start the server with PUBLIC_URL set",
  );
  // the QR codes are part of the page the server sends, not drawn later in the browser
  const html = await (await fetch(base)).text();
  check("QR codes are in the server-rendered page", (html.match(/role="img"/g) ?? []).length === 2);
  check("list rows carry no QR code or address", await screen.evaluate(() => [...document.querySelectorAll("[data-row]")].every((li) => !li.querySelector('[role="img"]') && !/calendar\.library/.test(li.innerText))));
  check("the official logo is loaded", await screen.evaluate(() => { const i = document.querySelector('header img'); return !!i && i.complete && i.naturalWidth > 0 && i.alt.includes("Libraries"); }));
  const src = await screen.evaluate(() => document.querySelector("main").dataset.timeSource);
  check("the clock comes from the time server (or says it fell back)", ["timeapi.io", "system", "device"].includes(src) || src.includes("."), `source: ${src}`);

  // the list is the next four events that have not ended, in order, by the synced clock
  const order = await screen.evaluate(async () => {
    const t = await (await fetch("/api/time")).json();
    const ev = (await (await fetch("/api/events")).json()).events;
    const local = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Toronto", dateStyle: "short", timeStyle: "medium" }).format(new Date(t.now)).replace(" ", "T");
    const expected = ev.filter((e) => e.end > local).slice(0, 4).map((e) => e.id);
    const shown = [...document.querySelectorAll("[data-row]")].map((li) => li.dataset.row);
    return { expected, shown };
  });
  check("the list is the next four events from now", order.shown.join() === order.expected.join(), order.shown.join(","));

  // the theme and motion level the server is set to, on <html>, with no way for a browser to choose another
  {
    const state = await (await fetch(`${base}/api/control`)).json();
    const attrs = async (path, headers = {}) => {
      const page = await (await fetch(`${base}${path}`, { headers })).text();
      const tag = page.match(/<html[^>]*>/)?.[0] ?? "";
      const attr = (name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "";
      return { theme: attr("data-theme"), source: attr("data-theme-source"), motion: attr("data-motion") };
    };
    const ids = await themeIds(screen);
    const other = ids.find((id) => id !== state.theme) ?? "";
    const plain = await attrs("/");
    check("the sign carries the server's theme and motion setting", !!state.theme && plain.theme === state.theme && plain.source === "setting" && plain.motion === state.motion, JSON.stringify({ plain, theme: state.theme, motion: state.motion }));
    const phonePage = await attrs(`/join?code=${code}`);
    check("the phone page carries the same theme and motion setting", phonePage.theme === state.theme && phonePage.motion === state.motion, JSON.stringify(phonePage));
    const forged = await attrs("/", { "x-theme-preview": other });
    check("a theme header sent by a browser is ignored", forged.theme === state.theme, JSON.stringify(forged));
    if (!previewRun) {
      const asked = await attrs(`/?theme=${other}`);
      check("?theme= is ignored without THEME_PREVIEW", asked.theme === state.theme && asked.source === "setting", JSON.stringify(asked));
    }
    check("the control route reports a known theme and motion level", ids.includes(state.theme) && ["full", "reduced", "off"].includes(state.motion), `${state.theme}, ${state.motion}; themes in the stylesheet: ${ids.join(", ")}`);
  }

  // text contrast in every theme, from the stylesheet the server sends (see scripts/contrast.mjs)
  {
    const page = await browser.newPage();
    await page.goto(`${base}/join?code=${code}`, { waitUntil: "domcontentloaded" });
    for (const s of summarise(await measureContrast(page))) {
      check(
        `${s.theme}: every text colour meets WCAG AA contrast (lowest ${s.lowest.ratio.toFixed(2)}:1, ${s.lowest.pair})`,
        s.ok,
        s.failed.map((f) => `${f.pair} ${f.fg} on ${f.bg} ${f.ratio}:1`).join("; "),
      );
    }
    await page.close();
  }

  // MOTION=off as the stylesheet applies it: on a sign cycling by itself (so the countdown bar runs), switching
  // <html data-motion> to off stops every animation
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    await intercept(page, "sign-motion", (u) => (u.pathname === "/api/control" ? { driven: false, filter: "all", focusId: null, guests: 0, now: Date.now(), build: "" } : null));
    await page.goto(base, { waitUntil: "networkidle2" });
    await wait(800);
    const [level, running] = await page.evaluate(() => [document.documentElement.dataset.motion, document.getAnimations().length]);
    await page.evaluate(() => (document.documentElement.dataset.motion = "off"));
    const after = await page.evaluate(() => document.getAnimations().length);
    // with the server at MOTION=full something is running before the switch; at reduced or off there may be nothing
    check("data-motion=off stops every animation, the countdown bar included", (level !== "full" || running > 0) && after === 0, `MOTION=${level}: ${running} running before, ${after} after`);
    await page.close();
  }

  // liquid: every display size fills edge to edge with nothing cut off
  for (const [w, h, name] of [[1080, 1920, "portrait-1080x1920"], [2160, 3840, "portrait-4k"], [768, 1366, "portrait-768x1366"], [1200, 1920, "portrait-wide-1200x1920"], [1080, 2340, "portrait-tall-1080x2340"], [1920, 1080, "landscape-1920x1080"], [1280, 800, "landscape-1280x800"]]) {
    await screen.setViewport({ width: w, height: h });
    await wait(900);
    const l = await layout(screen);
    const ok = l.fills && l.rows === 4 && l.rowsAboveFooter && l.rowTextInside && l.cardInside && l.clipped.length === 0 && l.bandOnRow && l.lineJoined && !l.scroll;
    check(`${name}: fills the display, four rows, nothing cut off, line joined`, ok, ok ? "" : JSON.stringify(l));
    await screen.screenshot({ path: join(out, `size-${name}.png`) });
  }
  await screen.setViewport({ width: 1080, height: 1920 });
  await wait(600);
  const shownTheme = (await layout(screen)).theme;
  if (shownTheme === "tmu-libraries") check("the selected row has a blue left edge like the card", (await layout(screen)).bandEdge === "rgb(0, 76, 155)");
  await screen.screenshot({ path: join(out, "01-screen.png") });

  // every theme, in portrait and landscape, while the server allows previews (THEME_PREVIEW=1)
  if (previewRun) {
    for (const id of await themeIds(screen)) {
      const page = await browser.newPage();
      await intercept(page, "sign-theme");
      // the two standard shapes, and two near square: 1:1 (the stacked, wide arrangement) and 4:3 (side by side,
      // with the narrower list); see the aspect bands in src/app/globals.css
      for (const [w, h, orientation] of [[1080, 1920, "portrait"], [1920, 1080, "landscape"], [1200, 1200, "square"], [1440, 1080, "4x3"]]) {
        await page.setViewport({ width: w, height: h });
        await page.goto(`${base}/?theme=${id}`, { waitUntil: "networkidle2" });
        await page.waitForFunction(() => !!document.querySelector("[data-band]") && !!document.querySelector("footer")?.dataset.footer, { timeout: 20000 }).catch(() => {});
        await wait(1500);
        const l = await layout(page);
        const ok = l.theme === id && l.fills && l.rows === 4 && l.rowsAboveFooter && l.rowTextInside && l.cardInside && l.clipped.length === 0 && l.bandOnRow && l.lineJoined && !l.scroll;
        check(`theme ${id}, ${orientation}: shown as asked, fills the display, nothing cut off, line joined`, ok, ok ? "" : JSON.stringify(l));
        // on a touchscreen sign, a finger at the middle of each row and of the Sign up tile lands on its button
        const taps = await page.evaluate(() => {
          const hits = (el) => {
            const r = el.getBoundingClientRect();
            return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el && Math.min(r.width, r.height) >= 44;
          };
          const rows = [...document.querySelectorAll("[data-row-tap]")];
          const tile = document.querySelector("[data-signup-tap]");
          return { touch: document.documentElement.dataset.theme && !!document.querySelector("main[data-touch]"), rows: rows.length, rowsHit: rows.every(hits), tile: !!tile && hits(tile) };
        });
        if (taps.touch) check(`theme ${id}, ${orientation}: every row and the Sign up tile can be tapped`, taps.rows === 4 && taps.rowsHit && taps.tile, JSON.stringify(taps));
        await page.screenshot({ path: join(out, `theme-${id}-${orientation}.png`) });
      }
      // a theme with an animated background loads it for itself only, and with MOTION=off nothing in it moves.
      // The server's MOTION cannot change here, so the attribute it would write is set directly.
      const backdrop = await page.evaluate(() => document.querySelector("[data-backdrop]")?.getAttribute("data-backdrop") ?? null);
      if (backdrop !== null) {
        check(`theme ${id}: its animated background is its own`, backdrop === id, backdrop);
        await page.setViewport({ width: 1080, height: 1920 });
        await page.evaluate(() => {
          document.documentElement.dataset.motion = "off";
        });
        await wait(300);
        const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
        check(`theme ${id}: nothing moves with MOTION=off`, running === 0, `${running} animations running`);
        await page.screenshot({ path: join(out, `theme-${id}-motion-off.png`) });
      }
      await page.close();
    }
    // the phone page in every theme: drawn in it, as a phone-sized sibling of the sign, with nothing cut off sideways
    for (const id of await themeIds(screen)) {
      const page = await browser.newPage();
      await intercept(page, "phone-theme");
      await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      await page.goto(`${base}/join?code=${code}&theme=${id}`, { waitUntil: "networkidle2" });
      const p = await page.evaluate(() => {
        const visible = (el) => !!el && el.getBoundingClientRect().width > 0;
        return {
          theme: document.documentElement.dataset.theme,
          brand: visible(document.querySelector("header img")) || /DME Lab/.test(document.querySelector("header")?.innerText ?? ""),
          heading: document.querySelector("h1")?.innerText.trim() ?? "",
          scroll: document.documentElement.scrollWidth > innerWidth,
        };
      });
      check(`phone page in ${id}: drawn in the theme with its header and heading, no sideways scroll`, p.theme === id && p.brand && /workshops and\s+events/i.test(p.heading) && !p.scroll, JSON.stringify(p));
      await page.screenshot({ path: join(out, `phone-theme-${id}.png`) });
      await page.close();
    }
  } else {
    console.log("SKIP  screenshots of each theme (start the server with THEME_PREVIEW=1 and set SMOKE_THEME_PREVIEW=1)");
  }

  const phone = await browser.newPage();
  await intercept(phone, "phone");
  // the pass and label this phone is given, to make sure neither is ever handed to Google
  let issued = null;
  phone.on("response", (r) => {
    if (r.url().endsWith("/api/control") && r.request().method() === "POST" && /"join"/.test(r.request().postData() ?? "")) void r.json().then((j) => (issued = j)).catch(() => {});
  });
  await phone.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await phone.goto(`${base}/join?code=${code}`, { waitUntil: "networkidle2" });
  await phone.screenshot({ path: join(out, "02-phone-join.png") });
  const smallPrint = await phone.evaluate(() => document.querySelector("main p.mt-auto")?.textContent ?? "");
  check(
    "the phone page's privacy line matches the analytics setting",
    gaRun ? /anonymous usage statistics/.test(smallPrint) && !/no record/.test(smallPrint) : /keeps no record of who you are/.test(smallPrint),
    smallPrint,
  );
  await phone.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Join").click());
  await phone.waitForFunction(() => document.body.innerText.includes("You are connected") || document.body.innerText.includes("On the screen now"), { timeout: 10000 });
  check("phone joins and receives the list", (await phone.evaluate(() => document.querySelectorAll("ul li button").length)) > 2);
  // the sign checks for phones every few seconds while none is connected
  await screen.waitForFunction((n) => Number(document.body.innerText.match(/(\d+) (?:person is|people are) browsing now/)?.[1] ?? 0) === n, { timeout: 12000 }, before + 1).catch(() => {});
  check("sign counts the phone", (await browsing()) === before + 1, `${before} before, ${await browsing()} now`);

  // the control route refuses a wrong code, a made-up pass, a bad filter, an unlisted event, an oversized body,
  // a body that is not JSON and a request from another site
  const refused = await phone.evaluate(async (code) => {
    const send = async (body, headers = { "Content-Type": "application/json" }) => fetch("/api/control", { method: "POST", headers, body: JSON.stringify(body) });
    const post = async (body, headers) => (await send(body, headers)).status;
    const fake = "00000000-0000-4000-8000-000000000000";
    const pass = (await (await send({ action: "join", code })).json()).guestId;
    const out = [
      await post({ action: "join", code: "WRONG1" }),
      await post({ action: "poll", code, guestId: fake }),
      await post({ action: "poll", code, guestId: `${fake}.abc.${"x".repeat(32)}` }),
      await post({ action: "set", code, guestId: pass, filter: "everything", focusId: null }),
      await post({ action: "set", code, guestId: pass, filter: "all", focusId: "not-an-event" }),
      await post({ action: "poll", code, guestId: pass, pad: "x".repeat(700) }),
      await post({ action: "poll", code, guestId: pass }, { "Content-Type": "text/plain" }),
    ];
    await send({ action: "leave", code, guestId: pass });
    return out;
  }, code);
  check("control route refuses bad requests", refused.join() === "403,401,401,400,404,413,415", refused.join());
  const foreign = await fetch(`${base}/api/control`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://elsewhere.example" }, body: JSON.stringify({ action: "join", code }) });
  check("control route refuses another site's page", foreign.status === 403, String(foreign.status));

  // made-up phones cannot be added without joining
  const count = async () => (await (await fetch(`${base}/api/control`)).json()).guests;
  const guestsBefore = await count();
  await Promise.all(Array.from({ length: 40 }, () => fetch(`${base}/api/control`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "poll", code, guestId: crypto.randomUUID() }) })));
  check("made-up phones are not counted", (await count()) === guestsBefore, `${guestsBefore} before, ${await count()} after`);

  const picked = await phone.evaluate(() => {
    const b = document.querySelectorAll("ul li button")[2];
    b.click();
    return b.querySelector("span.min-w-0 > span")?.textContent ?? "";
  });
  await screen.waitForFunction((t) => document.querySelector("article h2")?.textContent === t, { timeout: 6000 }, picked).catch(() => {});
  const pickedId = (await (await fetch(`${base}/api/control`)).json()).focusId;
  check("picking on the phone features it on the sign", (await featured()) === picked, `${picked}`);
  check("phone shows what is on the screen", await phone.evaluate((t) => document.body.innerText.includes("On the screen now") && document.querySelector("section h2")?.textContent === t, picked));
  check("phone shows a sign-up link for it", await phone.evaluate(() => /calendar\.library\.torontomu\.ca\/event\//.test(document.querySelector("section a")?.getAttribute("href") ?? "")));
  {
    // the link opens LibCal's registration section directly when the event takes registration
    const ev = (await (await fetch(`${base}/api/events`)).json()).events.find((e) => e.id === pickedId);
    const href = await phone.evaluate(() => document.querySelector("section a[data-signup-link]")?.getAttribute("href") ?? "");
    check("the phone's sign-up link goes straight to the event's registration on LibCal", !!ev && href === (ev.registration ? `${ev.url}#event-pre-registration` : ev.url), href);
  }
  await phone.screenshot({ path: join(out, "03-phone-live.png") });
  await screen.bringToFront(); // a background tab pauses CSS transitions
  await wait(1000);
  const after = await layout(screen);
  check("the line and the band follow the selection", after.bandOnRow && after.lineJoined);
  await screen.screenshot({ path: join(out, "04-screen-picked.png") });

  await phone.bringToFront();
  await phone.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Next").click());
  await wait(2500);
  check("Next moves the featured event", (await featured()) !== picked);
  await phone.evaluate(() => [...document.querySelectorAll("nav button")].find((b) => b.textContent.trim() === "In person").click());
  await wait(2500);
  check("filter shows on the sign", await screen.evaluate(() => document.querySelector("[data-filter]")?.textContent === "In person"));
  check("filtered list has no online events", await screen.evaluate(() => ![...document.querySelectorAll("section li")].some((li) => li.innerText.includes("· Online ·"))));

  if (gaRun) {
    // the page going away ends the session; this also says goodbye to the sign, as closing the page would
    await phone.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    const calls = await queued(phone);
    const events = calls.filter((c) => c[0] === "event").map(([, name, params]) => ({ name, ...params }));
    const one = (name, params) => events.some((e) => e.name === name && Object.entries(params).every(([k, v]) => e[k] === v));
    const script = googleRequests.find((g) => g.label === "phone" && /^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-/.test(g.url));
    check("with analytics on, the phone page loads the Google tag", !!script && (await phone.evaluate(() => typeof window.gtag === "function")), script?.url ?? "no request for the tag");
    const consent = calls.find((c) => c[0] === "consent" && c[1] === "default")?.[2] ?? {};
    const config = calls.find((c) => c[0] === "config")?.[2] ?? {};
    check(
      "advertising consent is denied, Google signals are off and the address sent has no query",
      consent.ad_storage === "denied" && consent.ad_user_data === "denied" && consent.ad_personalization === "denied" && ["denied", "granted"].includes(consent.analytics_storage) &&
        config.allow_google_signals === false && config.allow_ad_personalization_signals === false && /\/join$/.test(config.page_location ?? ""),
      JSON.stringify({ consent, config }),
    );
    check("phone_join is sent once, with no parameters", events.filter((e) => e.name === "phone_join").length === 1 && Object.keys(events.find((e) => e.name === "phone_join")).length === 1);
    check("phone_pick_event is sent for a pick from the list, with its LibCal event id", !!pickedId && one("phone_pick_event", { libcal_event_id: pickedId, method: "list" }), pickedId);
    check("phone_pick_event is sent for Next", one("phone_pick_event", { method: "next" }));
    check("phone_filter is sent with the filter", one("phone_filter", { filter: "in_person" }));
    check("phone_session_end is sent on leaving, by beacon, with two picks", events.some((e) => e.name === "phone_session_end" && e.pick_count === 2 && e.session_seconds >= 1 && e.transport_type === "beacon"));
    const sent = JSON.stringify(calls) + googleRequests.map((g) => g.url + g.body).join(" ");
    const secrets = [issued?.guestId, issued?.guestId?.split(".")[0], issued?.label, code].filter(Boolean);
    check("nothing sent or queued for Google holds the pass, the guest label or the join code", secrets.length === 4 && secrets.every((v) => !sent.includes(v)), secrets.length === 4 ? "" : "the join answer was not seen");
    console.log(`      events queued: ${events.map((e) => e.name).join(", ")}`);
  }
  await phone.close();
  // a phone that closes says goodbye; if that message is lost, the sign drops it after 12 seconds
  // with every event shown again, the filter box is gone
  await screen.waitForFunction(() => !document.querySelector("[data-filter]"), { timeout: 20000 }).catch(() => {});
  // if someone else has a phone connected to this sign, the filter is theirs to keep until they leave or go idle
  const others = await screen.evaluate(() => /\d+ (person is|people are) browsing now/.test(document.body.innerText));
  check("filter clears when the last phone leaves", others || (await screen.evaluate(() => !document.querySelector("[data-filter]"))), others ? "skipped: another phone is still connected" : "");

  // touch on the sign itself (TOUCH=1), or, without it, nothing tappable and the route refusing the sign's tap
  {
    const state = await (await fetch(`${base}/api/control`)).json();
    if (state.touch) {
      // touch emulation reloads the page; wait for it to settle again
      await screen.bringToFront();
      await screen.setViewport({ width: 1080, height: 1920, hasTouch: true });
      await screen.waitForFunction(() => document.querySelectorAll("[data-row-tap]").length === 4 && document.querySelector("footer")?.dataset.footer === "phone", { timeout: 20000 }).catch(() => {});
      await wait(1200);
      const target = await screen.evaluate(() => {
        const row = [...document.querySelectorAll("[data-row]")].find((li) => li.getAttribute("aria-current") !== "true" && li.querySelector("[data-row-tap]"));
        return row ? { id: row.dataset.row, title: row.querySelector("h3")?.textContent ?? "" } : null;
      });
      const sizes = await screen.evaluate(() => [...document.querySelectorAll("[data-row-tap]")].map((b) => Math.round(Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))));
      check("every row on a touchscreen sign is a button at least 44 CSS pixels high", sizes.length === 4 && sizes.every((s) => s >= 44), sizes.join(", "));
      if (target) {
        await screen.tap(`[data-row-tap="${target.id}"]`);
        await screen.waitForFunction((t) => document.querySelector("article h2")?.textContent === t, { timeout: 4000 }, target.title).catch(() => {});
        check("tapping a row on the sign features that event", (await featured()) === target.title, target.title);
        let reported = {};
        for (let i = 0; i < 10 && !(reported.focusId === target.id && reported.driven); i++) {
          reported = await (await fetch(`${base}/api/control`)).json();
          if (!(reported.focusId === target.id && reported.driven)) await wait(300);
        }
        check("the control route reports the tapped event, so phones follow it", reported.focusId === target.id && reported.driven === true, JSON.stringify({ focusId: reported.focusId, driven: reported.driven }));
        await wait(1500);
        check("the sign's carousel holds the tapped event (no countdown bar)", await screen.evaluate(() => !document.querySelector("[data-featured] .animate-countdown") && document.querySelector("main")?.dataset.touch === "true"));
        await screen.screenshot({ path: join(out, "09-screen-tapped-row.png") });
        // a phone that joins now sees the tapped event
        const second = await browser.newPage();
        await intercept(second, "phone-touch");
        await second.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        await second.goto(`${base}/join?code=${code}`, { waitUntil: "networkidle2" });
        await second.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Join").click());
        await second.waitForFunction((t) => document.querySelector("section h2")?.textContent === t, { timeout: 10000 }, target.title).catch(() => {});
        check("a phone shows the event tapped on the sign", await second.evaluate((t) => document.querySelector("section h2")?.textContent === t, target.title));
        await second.evaluate(() => window.dispatchEvent(new Event("pagehide")));
        await second.close();
      } else {
        check("tapping a row on the sign features that event", false, "no row to tap");
      }
      // the Sign up tile opens the sheet: a QR code for the event's LibCal registration, closed with Done
      await screen.bringToFront();
      await screen.tap("[data-signup-tap]");
      await screen.waitForSelector("[data-signup-sheet]", { timeout: 4000 }).catch(() => {});
      const sheet = await screen.evaluate(() => {
        const s = document.querySelector("[data-signup-sheet]");
        return { url: s?.dataset.signupUrl ?? "", qr: s?.querySelectorAll('[role="img"] svg').length ?? 0, modal: s?.getAttribute("aria-modal"), focus: document.activeElement?.textContent?.trim() ?? "" };
      });
      const shown = (await (await fetch(`${base}/api/events`)).json()).events.find((e) => sheet.url.startsWith(e.url));
      check(
        "the Sign up tile opens a sheet with a QR code for the event's LibCal registration, focus on Done",
        sheet.qr === 1 && sheet.modal === "true" && !!shown && sheet.url === (shown.registration ? `${shown.url}#event-pre-registration` : shown.url) && sheet.focus === "Done",
        JSON.stringify(sheet),
      );
      await screen.screenshot({ path: join(out, "10-screen-signup-sheet.png") });
      await screen.tap("[data-signup-sheet] button");
      await wait(300);
      check("Done closes the sign-up sheet", await screen.evaluate(() => !document.querySelector("[data-signup-sheet]")));
      await screen.setViewport({ width: 1080, height: 1920 });
    } else {
      const drawn = await screen.evaluate(() => document.querySelectorAll("[data-row-tap], [data-signup-tap]").length);
      const refused = await screen.evaluate(async (code) => (await fetch("/api/control", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "touch", code, focusId: "x" }) })).status, code);
      check("without TOUCH the sign draws nothing tappable and the route refuses a tap", drawn === 0 && refused === 403, `${drawn} buttons, status ${refused}`);
    }
  }
  check("no console errors on the sign", errors.length === 0, errors.slice(0, 2).join(" | "));

  // When something fails, the sign says nothing about it. These failures are made inside the test only, by
  // answering the page's own requests from here; there is no way to cause them from outside.
  const ALARMING = /error|unavailable|problem|offline|back soon|went wrong|could not/i;

  // (1) phone control stops answering: the footer quietly offers the calendar, and the phone invitation returns
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    let down = true;
    await intercept(page, "sign-control-down", (u) => (down && u.pathname === "/api/control" ? "abort" : null));
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelector("footer")?.dataset.footer === "calendar", { timeout: 20000 }).catch(() => {});
    const f = await page.evaluate(() => {
      const footer = document.querySelector("footer");
      return { kind: footer?.dataset.footer, qr: footer?.querySelectorAll('[role="img"] svg').length ?? 0, calendar: footer?.dataset.calendarUrl ?? "", text: footer?.innerText ?? "" };
    });
    check("when phone control fails, the footer shows the calendar QR code and no failure wording", f.kind === "calendar" && f.qr === 1 && f.calendar === calendar && !ALARMING.test(f.text), f.text.replace(/\s+/g, " "));
    await page.screenshot({ path: join(out, "06-screen-control-down.png") });
    down = false;
    await page.waitForFunction(() => document.querySelector("footer")?.dataset.footer === "phone", { timeout: 20000 }).catch(() => {});
    check("when phone control answers again, the phone invitation returns", await page.evaluate(() => document.querySelector("footer")?.dataset.footer === "phone"));
    await page.close();
  }

  // (1b) an event in progress stays listed with a "Happening now" badge. The test adds one, started ten minutes ago
  // by the time server's clock, to the list the page receives, and has the control route feature it, which also
  // makes the sign fetch the list again. Nothing is changed on the server.
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    const t = await (await fetch(`${base}/api/time`)).json();
    const local = (ms) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Toronto", dateStyle: "short", timeStyle: "medium" }).format(new Date(ms)).replace(" ", "T");
    const real = await (await fetch(`${base}/api/events`)).json();
    const live = { ...real.events[0], id: "smoke-live", title: "Smoke test event in progress", start: local(t.now - 10 * 60_000), end: local(t.now + 50 * 60_000) };
    const data = { ...real, events: [live, ...real.events] };
    await intercept(page, "sign-live", (u) =>
      u.pathname === "/api/control" ? { driven: true, filter: "all", focusId: "smoke-live", guests: 1, now: Date.now(), build: "" }
      : u.pathname === "/api/events" ? data
      : null,
    );
    await page.goto(base, { waitUntil: "domcontentloaded" });
    // the row appears when the list arrives; the card follows at the next control answer, a second later
    await page.waitForFunction(() => !!document.querySelector('[data-row="smoke-live"] [data-live]') && !!document.querySelector("[data-featured] [data-live]"), { timeout: 30000 }).catch(() => {});
    const b = await page.evaluate(() => ({
      row: document.querySelector('[data-row="smoke-live"] [data-live]')?.textContent ?? "",
      card: !!document.querySelector("[data-featured] [data-live]"),
      ping: !!document.querySelector('[data-row="smoke-live"] [data-live] .animate-ping'),
    }));
    check("an event in progress stays listed with a pinging Happening now badge, on its row and the card", b.row.includes("Happening now") && b.card && b.ping, JSON.stringify(b));
    await page.screenshot({ path: join(out, "06b-screen-happening-now.png") });
    await page.close();
  }

  // (2) the sign fails while drawing: the error page is a calm calendar poster with a QR code
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    // the control route reports an event the sign has not heard of, so it fetches the list again; the list it gets is malformed
    await intercept(page, "sign-error", (u) =>
      u.pathname === "/api/control" ? { driven: true, filter: "all", focusId: "no-such-event", guests: 1, now: Date.now(), build: "" }
      : u.pathname === "/api/events" ? { fetchedAt: "", events: 5, sample: false }
      : null,
    );
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!document.querySelector("main[data-calendar-url]"), { timeout: 20000 }).catch(() => {});
    const e = await page.evaluate(() => {
      const main = document.querySelector("main[data-calendar-url]");
      return { url: main?.dataset.calendarUrl ?? "", qr: main?.querySelectorAll('[role="img"] svg').length ?? 0, logo: !!main?.querySelector("img[alt*='Libraries']"), text: main?.innerText ?? "", fills: !!main && Math.abs(main.getBoundingClientRect().height - innerHeight) < 1 };
    });
    check("the sign's error page shows the calendar QR code and no failure wording", e.qr === 1 && e.logo && e.fills && e.url === calendar && e.text.includes(e.url.replace(/^https?:\/\//, "")) && !ALARMING.test(e.text), e.text.replace(/\s+/g, " ").slice(0, 160));
    await page.screenshot({ path: join(out, "07-screen-error.png") });
    await page.close();
  }

  // (3) the phone page fails while drawing: a link to the calendar, not a QR code a phone cannot scan
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await intercept(page, "phone-error", (u) => (u.pathname === "/api/events" ? { fetchedAt: "", events: 5, sample: false } : null));
    await page.goto(`${base}/join?code=${code}`, { waitUntil: "networkidle2" });
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Join")?.click());
    await page.waitForFunction(() => !!document.querySelector("main[data-calendar-url]"), { timeout: 15000 }).catch(() => {});
    const p = await page.evaluate(() => {
      const main = document.querySelector("main[data-calendar-url]");
      const a = main?.querySelector("a");
      return { href: a?.getAttribute("href") ?? "", link: a?.textContent?.trim() ?? "", qr: main?.querySelectorAll('[role="img"]').length ?? -1, text: main?.innerText ?? "" };
    });
    check("the phone page's error page links to the calendar and says nothing of a failure", p.href === calendar && p.link === "See all workshops and events" && p.qr === 0 && !ALARMING.test(p.text), p.text.replace(/\s+/g, " ").slice(0, 120));
    await page.screenshot({ path: join(out, "08-phone-error.png") });
    await page.close();
  }

  // a sign on a local address with no public address set must not invite people to scan a code no phone can
  // open: its footer QR code leads to the Library's public events calendar instead, and its address is printed
  const local = process.env.SMOKE_NO_PUBLIC_URL;
  if (local) {
    const page = await browser.newPage();
    await intercept(page, "sign-local");
    await page.setViewport({ width: 1080, height: 1920 });
    await page.goto(local, { waitUntil: "networkidle2" });
    await wait(1000);
    const f = await page.evaluate(() => {
      const footer = document.querySelector("footer");
      return {
        qr: footer?.querySelectorAll('[role="img"] svg').length ?? 0,
        label: footer?.querySelector('[role="img"]')?.getAttribute("aria-label") ?? "",
        calendar: footer?.dataset.calendarUrl ?? "",
        join: footer?.dataset.joinUrl ?? "",
        text: footer?.innerText ?? "",
      };
    });
    const printed = f.calendar.replace(/^https?:\/\//, "").replace(/\/$/, "");
    check(
      "with no public address on localhost, the footer QR code leads to the events calendar",
      f.qr === 1 && /calendar/.test(f.label) && f.calendar === calendar && !f.join && f.text.includes(printed) && !f.text.includes(code),
      `${f.calendar} | ${f.text.replace(/\s+/g, " ").slice(0, 100)}`,
    );
    await page.screenshot({ path: join(out, "05-screen-no-public-address.png") });
    await page.close();

    // the second server runs without THEME_PREVIEW: an address cannot restyle it
    const localState = await (await fetch(`${local}/api/control`)).json();
    const localTag = async (path) => ((await (await fetch(`${local}${path}`)).text()).match(/<html[^>]*>/)?.[0] ?? "");
    const other = (await themeIds(screen)).find((id) => id !== localState.theme);
    check("without THEME_PREVIEW, ?theme= is ignored", (await localTag(`/?theme=${other}`)).includes(`data-theme="${localState.theme}"`), `asked for ${other}`);
    // the second server runs without TOUCH: nothing on its sign can be tapped and its route refuses a tap
    if (!localState.touch) {
      const plain = await browser.newPage();
      await intercept(plain, "sign-no-touch");
      await plain.setViewport({ width: 1080, height: 1920 });
      await plain.goto(local, { waitUntil: "networkidle2" });
      const drawn = await plain.evaluate(() => document.querySelectorAll("[data-row-tap], [data-signup-tap], main[data-touch]").length);
      const refused = await plain.evaluate(async (code) => (await fetch("/api/control", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "touch", code, focusId: "x" }) })).status, code);
      check("without TOUCH the sign draws nothing tappable and the route refuses a tap", drawn === 0 && refused === 403, `${drawn} buttons, status ${refused}`);
      await plain.close();
    }
    // started with MOTION=off: nothing moves, the countdown bar and the Happening now dot included
    if (localState.motion === "off") {
      const still = await browser.newPage();
      await intercept(still, "sign-motion-off");
      await still.setViewport({ width: 1080, height: 1920 });
      await still.goto(local, { waitUntil: "networkidle2" });
      await wait(1500);
      const m = await still.evaluate(() => ({ motion: document.documentElement.dataset.motion, running: document.getAnimations().length }));
      check("with MOTION=off the sign carries data-motion=off and nothing animates", m.motion === "off" && m.running === 0, JSON.stringify(m));
      await still.screenshot({ path: join(out, "motion-off-portrait.png") });
      await still.close();
    } else {
      console.log(`SKIP  MOTION=off (the second server runs with MOTION=${localState.motion})`);
    }
  } else {
    console.log("SKIP  footer without a public address (set SMOKE_NO_PUBLIC_URL to check it)");
    // not counted as a pass or a failure
  }

  // the sign, its error screens included, never loads analytics; the phone page only when it is turned on
  const fromSign = googleRequests.filter((g) => g.label.startsWith("sign"));
  check("the sign makes no request to a Google host", fromSign.length === 0, fromSign.map((g) => g.url).slice(0, 2).join(" "));
  if (!gaRun) {
    const fromPhone = googleRequests.filter((g) => g.label.startsWith("phone"));
    check("the phone page makes no request to a Google host", fromPhone.length === 0, fromPhone.map((g) => g.url).slice(0, 2).join(" "));
  }
} catch (e) {
  check("smoke run", false, e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
