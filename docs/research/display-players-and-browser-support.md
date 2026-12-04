# Display players and browser support

This research asks one question: on which display players and browsers can the sign and the phone page be expected to run? It was prompted when hosting was reopened, before online hosting was chosen as the preferred direction (see [Hosting](../decisions/2026-12-03-hosting.md)). With an online host, the display needs only a browser or player recent enough for the sign and outbound internet access, so this research still applies. The sign may be shown by a browser on a small PC, by Chromium on a Raspberry Pi or by the built-in browser of a BrightSign player.

**Status of this research:** it is a desk study, carried out on December 3, 2026. Version numbers come from the vendors' published documentation, and the list of features comes from reading this project's code and its built stylesheet. **Nothing has been run on a Raspberry Pi or on a BrightSign player.** The application has only ever run in desktop Chrome on a development machine. Every verdict below is therefore "expected", not "confirmed", and the last section explains how to confirm it on a real device.

## Summary

- **The stylesheet sets the floor.** Tailwind CSS 4 states that it targets Chrome 111, Safari 16.4 and Firefox 128 and "will not work in older browsers". The project's own code adds no higher requirement.
- **A BrightSign player on BrightSignOS 9.1 (Chromium 120) or 10.0 (Chromium 148) is expected to work.** As of this writing, 9.1 is a general release for Series 3, 4, 5 and 6 players and 10.0 is a general release for Series 4, 5 and 6.
- **A BrightSign player on BrightSignOS 9.0 or 8.5 (Chromium 87), or anything older, will not work.** The page would arrive without its layout, and the sign's requests to its own server would fail. Such a player must have its operating system updated first. A player that cannot be updated to 9.1 cannot show this sign.
- **A Raspberry Pi with a current Raspberry Pi OS and an up-to-date Chromium is expected to work.** The exact Chromium version it ships could not be confirmed, but the Debian release it is based on carried Chromium 154 in September 2026, far above the floor.
- **Phones need iOS 16.4 or later, or a current Chrome on Android.** Older iPhones are the main risk on the phone page.
- **Unknown:** performance on low-powered players, the behaviour of the optional Chromium 110 build on BrightSignOS 9.0 and anything about running the server on a BrightSign player itself.

## What the vendors state

### Tailwind CSS 4

The Tailwind CSS upgrade guide says that version 4 "is designed for modern browsers" and targets Safari 16.4, Chrome 111 and Firefox 128, that it depends on modern CSS features such as `@property` and `color-mix()` for core features and that it "will not work in older browsers". Its advice for older browsers is to stay on version 3.4. The compatibility page gives the same three versions.

This project uses Tailwind CSS 4.3.5.

### Next.js 15

Next.js 15 states a much lower floor for its own JavaScript: Chrome 64, Edge 79, Firefox 67, Opera 51 and Safari 12. The framework is therefore not the limit. The stylesheet and three browser features used by this project's code are.

### BrightSign

<!-- TODO: add a photo of a BrightSign player here. Searched December 3, 2026: Openverse, Flickr (Creative Commons filters), Wikimedia Commons (search and digital signage categories) and BrightSign's news page found no openly licensed photo of a player, and brightsign.biz is marked "All Rights Reserved" with no media kit. Options: photograph a unit the lab or the Library has access to, or ask BrightSign through brightsign.biz/contact-us for written permission to use a product photo. Record the result in assets/CREDITS.md. -->

BrightSign publishes a table of which Chromium and Node.js versions each BrightSignOS release contains:

| BrightSignOS | Chromium | Node.js on the player |
| --- | --- | --- |
| 10.0.x | 148 | 24 |
| 9.1.x | 120 | 18.18.2 |
| 8.5.x and 9.0.x | 87 | 14.17.6 |
| 8.1.x to 8.4.x | 69 | 10 |
| 8.0.x | 65 | 8 to 10 |
| 7.1.x and earlier | 45 or older | 5 or none |

From the release notes:

- **9.1** uses Chromium 120 for its HTML widget. Release 9.1.92 (November 27, 2025) was a general release for Series 5 and Series 6 players. Release 9.1.151 (August 18, 2026) is described as a single firmware version across Series 3, 4, 5 and 6 players, with Chromium 120 supported on all of them. Before that release, 9.1 was a beta for Series 3 and 4.
- **10.0** uses Chromium 148 and Node.js 24. Release 10.0.39 (November 30, 2026) is a general release for Series 4, 5 and 6 players. Series 3 is not supported, and Chromium 87 is no longer available.
- **9.0** uses Chromium 87 by default. BrightSign's guidance describes optional newer Chromium builds in later 9.0 releases, switched on with a registry setting: Chromium 110 from 9.0.145.1 and Chromium 120 from 9.0.168. That guidance page could not be opened when this research was done, so the details come from search summaries and from a third-party signage vendor's instructions, which describe it for Series 5 players. Treat this route as unconfirmed.

Which release a given player is running depends on when it was bought and whether it has been updated. A Series 4 or Series 5 player that has not been updated may still be on 8.5 or 9.0, with Chromium 87.

### Raspberry Pi OS

![A Raspberry Pi 5 single-board computer seen from above, with its two micro HDMI ports and USB-C power port along the bottom edge and USB and Ethernet ports on the right](../assets/raspberryPi5.jpg "A Raspberry Pi 5. A Raspberry Pi 4 or 5 is the cautious choice for a kiosk build.") {width=60%}
*Photo: SimonWaldherr, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Raspberry_Pi_5.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified (cropped and resized).*

Raspberry Pi OS moved to Debian 13 ("Trixie") in October 2025. Raspberry Pi's own kiosk tutorial uses Chromium on the 64-bit desktop image and requires a Raspberry Pi 3 or newer with at least 1 GB of memory.

- **The Chromium version was not confirmed.** Raspberry Pi does not state it in the sources read. Debian's own Trixie packages reached Chromium 154 in September 2026, and Raspberry Pi OS draws on the same base, so an updated system should be well above Chrome 111. This is an inference.
- **The browser may not be installed.** A report on the Raspberry Pi OS update of November 30, 2026 says that Chromium and Firefox are no longer installed by default and that a browser is chosen at first set-up. A kiosk build should install Chromium explicitly.
- **Older releases are unknown.** A Raspberry Pi left on an older release of the operating system and never updated could have a much older Chromium. Check before relying on it.

## What this project's code uses

The minimum versions are from MDN's browser compatibility data. "Chromium" here covers Chrome, the Chromium build on a Raspberry Pi and the Chromium inside BrightSignOS.

| Feature | Where it is used | Chromium | Safari | If it is missing |
| --- | --- | --- | --- | --- |
| Cascade layers (`@layer`) | Tailwind 4 puts its theme, base styles and every utility class inside layers | 99 | 15.4 | The browser discards the layered rules. The page arrives with almost no styling. **Fatal** |
| Registered properties (`@property`) | Tailwind 4, for gradients, transforms and shadows | 85 | 16.4 | Tailwind supplies a fallback for some browsers. Minor |
| `color-mix()` and oklab | Tailwind 4, for part-transparent colours such as the band behind the selected row | 111 | 16.2 | The built stylesheet carries a plain colour first and only upgrades it where `color-mix()` is supported. No visible effect in this build |
| oklch colours | Tailwind's default palette | 111 | 15.4 | Not present in this build: the sign uses only the TMU colours, which are written as hex values |
| Dynamic viewport height (`dvh`) | The sign's design-pixel unit (`src/app/globals.css`), the phone page and the error page | 108 | 15.4 | The unit that every size on the sign is multiplied by becomes invalid, so the layout collapses. **Fatal for the sign** |
| The `translate` property | Tailwind 4 utilities that position the connector line | 104 | 14.1 | The line between the card and the row is misplaced. Cosmetic |
| `min()`, `inset`, flexbox `gap`, `:where()` | Tailwind 4 and the design-pixel unit | 79 to 88 | 14.1 or earlier | Layout faults. All are present in Chromium 88 and later |
| `@media (orientation)` | Switching between the portrait and landscape layouts | All | All | Not applicable |
| `AbortSignal.timeout()` | Every request the sign and the phone page make to this application | 103 | 16 | The request is never sent. The sign shows "Phone control is offline", stops refreshing events and uses the display's own clock. **Fatal for a live sign** |
| `ResizeObserver` | Measuring where the connector line runs | 64 | 13.1 | The sign fails to draw |
| `Intl.DateTimeFormat` with `formatToParts` and `hourCycle` | Toronto time for the "not started yet" rule | 73 | 13 | Wrong or missing times |
| `navigator.sendBeacon` | The phone page saying goodbye when it closes | 39 | 11.1 | None: the call is skipped if absent, and the 12-second rule removes the phone |
| `document.fonts` | Measuring again once the typeface has loaded | 35 | 10 | None: the call is skipped if absent |
| `crypto.randomUUID` | The smoke test only, in Node.js. The server uses Node's own `crypto` module | Not applicable | Not applicable | Not applicable to any display |
| `sessionStorage` | Limiting automatic reloads to one every five minutes | All | All | The sign does not reload itself for a new build |

Three conclusions follow:

1. **Below Chromium 99 the page is unusable**, because the layered stylesheet is discarded. No amount of configuration changes this.
2. **Below Chromium 108 the sign's layout fails** even where layers work, because of the `dvh` unit.
3. **From Chromium 108 to 110 nothing that this build uses is missing**, but that range is below the floor Tailwind states, so it should be treated as unsupported until tested.

## Compatibility table

"Expected to work" means every feature in the table above is present in that browser. It does not mean the combination has been tested: none has, apart from desktop Chrome.

| Player or browser | Browser engine | Verdict | Notes |
| --- | --- | --- | --- |
| Desktop Chrome on a development machine | Current Chrome | **Works** (tested by the smoke test) | The only tested combination |
| Small PC with a current Chrome, Edge or Chromium | Current Chromium | Expected to work | Untested on the eventual hardware |
| Raspberry Pi 4 or 5, current Raspberry Pi OS, Chromium kept up to date | Not confirmed. Debian's Trixie packages were at 154 in September 2026 | Expected to work | Untested. Animation smoothness at 4K is unknown |
| Raspberry Pi 3, or a Pi with 1 GB of memory | As above | Unknown | Meets the minimum for Raspberry Pi's kiosk tutorial. Performance, and running the server on the same device, are untested |
| Raspberry Pi on an old, un-updated operating system release | Unknown | Unknown | Check the Chromium version first |
| BrightSign, BrightSignOS 10.0 (Series 4, 5 and 6) | Chromium 148 | Expected to work | Untested |
| BrightSign, BrightSignOS 9.1 (Series 3, 4, 5 and 6) | Chromium 120 | Expected to work | Untested. Performance on Series 3 and entry-level models is unknown |
| BrightSign, BrightSignOS 9.0 with the optional Chromium 120 build | Chromium 120 | Unknown | The route is unconfirmed. Updating to 9.1 is the documented path |
| BrightSign, BrightSignOS 9.0 with the optional Chromium 110 build | Chromium 110 | Unknown | Below Tailwind's stated floor, although nothing this build uses is missing |
| BrightSign, BrightSignOS 8.5 or 9.0 as shipped | Chromium 87 | **Will not work** | No cascade layers, no `dvh`, no `AbortSignal.timeout()` |
| BrightSign, BrightSignOS 8.4 or earlier | Chromium 69 or older | **Will not work** | As above, and more |
| iPhone or iPad on iOS 16.4 or later | Safari 16.4 or later | Expected to work | The phone page has not been tested on a real phone |
| iPhone on iOS 15.4 to 16.3 | Safari 15.4 to 16.3 | Unknown | Layers and `dvh` are present, and registered properties are not. Below Tailwind's stated floor |
| iPhone on iOS 15.3 or earlier | Safari 15.3 or earlier | **Will not work** | The phone page arrives without its styling |
| Android phone with a current Chrome | Current Chrome | Expected to work | Untested on a real phone |

A learner whose phone cannot show the phone page loses nothing essential: the QR code and address on the sign's featured card still lead straight to the event's LibCal page.

## Other points that depend on the player

- **Orientation.** The sign chooses its portrait or landscape layout from what the browser reports. The player must present a portrait page to the browser. If only the panel is turned and the player still outputs a landscape picture, the sign will draw its landscape layout on its side. On a BrightSign player the HTML widget takes a rotation setting when it is created. On a Raspberry Pi the display is rotated in the operating system's screen settings.
- **Running the server on a BrightSign player.** BrightSignOS 9.1 includes Node.js 18.18.2 and 10.0 includes Node.js 24. Next.js 15 requires Node.js 18.18 or later to run, so the versions are compatible on paper. BrightSign documents its Node.js as limited to JavaScript modules, loaded from the storage card. Whether a Next.js production server starts and stays up in that environment is unknown, and no account of anyone doing it was found. The application could not be built on the player in any case: the build tools need Node.js 20 or later and platform-specific components. Treat this shape as experimental.
- **Plain HTTP on a local network.** A server on a small PC or a Raspberry Pi would normally be reached over plain HTTP at a private address. Google's announcement of HTTPS by default in Chrome says the new warning applies to public sites and that private addresses stay exempt. The phone page uses no browser feature that requires HTTPS. How Safari and other browsers treat a plain HTTP address opened from a QR code should be checked on real phones.
- **Framing.** The application forbids other sites from embedding it in a frame. A BrightSign HTML widget and a kiosk browser load the page directly, so this does not affect them. A signage platform that shows web pages inside a frame of its own would be blocked.

## How to check on a real device

1. **Find the version.**
   - BrightSign: the player's operating system version is shown on its start-up screen and in its diagnostic web pages. Look it up in the table above. For the exact browser, BrightSign documents a web inspector for the HTML widget (default port 2999, switched on through the `enable_web_inspector` registry setting, for use outside production only): connect from desktop Chrome and read `navigator.userAgent`.
   - Raspberry Pi: open `chrome://version` in Chromium.
2. **Run a feature check.** In the browser's console on the device, each of these should answer `true`:

   ```js
   CSS.supports("height", "100dvh");
   CSS.supports("color", "color-mix(in oklab, red, blue)");
   typeof CSSLayerBlockRule !== "undefined";
   typeof AbortSignal.timeout === "function";
   ```

3. **Load the sign and look.** Point the device at a running copy of the sign. Compare it with the reference screenshots that the smoke test saves. Check that the layout fills the display in the intended orientation, that the footer does not read "Phone control is offline", that the clock is right and that the connector line meets the selected row.
4. **Leave it running.** Watch a full carousel cycle for stutter, then leave the sign on for a day and check memory use and that events have refreshed.
5. **Join from real phones** over the network learners will use, including the oldest iPhone available.

## If an older browser must be supported

Supporting Chromium 87 would mean replacing the stylesheet approach, not adjusting it. Tailwind's own advice for older browsers is version 3.4. The `dvh` unit and `AbortSignal.timeout()` would also need fallbacks. That is a change to the styling and the browser code, it is not small and it has not been started. Updating the player to BrightSignOS 9.1 or later, where the hardware allows it, is the simpler path.

## Sources

Read on December 3, 2026.

- Tailwind CSS, upgrade guide, "Browser requirements": <https://tailwindcss.com/docs/upgrade-guide>
- Tailwind CSS, compatibility: <https://tailwindcss.com/docs/compatibility>
- Next.js 15, supported browsers: <https://nextjs.org/docs/15/architecture/supported-browsers>
- BrightSign, Chromium, Node.js and BrightSignOS versions: <https://docs.brightsign.biz/develop/chromium-nodejs-and-bos-versions.md>
- BrightSign, BrightSignOS 9.1 release notes: <https://docs.brightsign.biz/releases/91>
- BrightSign, BrightSignOS 10.0 release notes: <https://docs.brightsign.biz/releases/100.md>
- BrightSign, Chromium downloads for current and older versions: <https://docs.brightsign.biz/releases/chromium-downloads.md>
- BrightSign, roHtmlWidget (rotation, storage, web inspector): <https://docs.brightsign.biz/develop/rohtmlwidget.md>
- BrightSign, Node.js on the player: <https://docs.brightsign.biz/develop/nodejs>
- BrightSign, upgrade to Chromium 110 or 120 (could not be opened, known from search summaries only): <https://docs.brightsign.biz/hardware/upgrade-to-chromium-110120>
- embed signage, enabling BrightSign's Chromium beta through the registry (third party): <https://support.embedsignage.com/en/articles/10702020-how-to-enable-brightsign-s-chromium-version-beta-via-registry>
- ScreenCloud, why some apps cannot display on older players (third party, confirms the Chromium limits of BrightSignOS 8.x and 9.0): <https://help.screencloud.com/en/articles/10115418-why-certain-apps-can-not-display-on-older-samsung-tizen-lg-webos-signage-and-brightsign-models>
- Raspberry Pi, how to use a Raspberry Pi in kiosk mode: <https://www.raspberrypi.com/tutorials/how-to-use-a-raspberry-pi-in-kiosk-mode/>
- Raspberry Pi, Trixie, the new version of Raspberry Pi OS: <https://www.raspberrypi.com/news/trixie-the-new-version-of-raspberry-pi-os/>
- Linuxiac, report on the Raspberry Pi OS update of November 30, 2026: <https://linuxiac.com/?p=224051>
- Debian package tracker, Chromium 154 accepted for Trixie: <https://tracker.debian.org/news/1816981/accepted-chromium-1540803757-1deb13u1-source-into-proposed-updates/>
- Google, Chrome warns before insecure HTTP connections: <https://blog.google/security/chrome-now-warns-before-insecure-http-connections/>
- gHacks, Chrome to enable HTTPS by default in October 2026: <https://www.ghacks.net/2025/10/30/google-chrome-to-enable-https-by-default-in-october-2026/>
- MDN browser compatibility data, the source of the minimum versions in the feature table: <https://github.com/mdn/browser-compat-data>

## Related documents

- [Hosting](../decisions/2026-12-03-hosting.md)
- [05 - Deployment and operations](../05-deployment-and-operations.md)
- [03 - Sign display](../03-sign-display.md)
- [01 - System architecture](../01-system-architecture.md)
