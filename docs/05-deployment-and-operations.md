# 05 - Deployment and Operations

This document covers the ways the application can be run, the steps for each, every setting, how it behaves when left unattended, its security headers, testing and what must be done before launch.

**Status:** the preferred deployment is an online host at a public HTTPS address. The provider has not been chosen. See [Hosting](decisions/2026-12-03-hosting.md). The application has only run on a development machine, in desktop Chrome. It has not been deployed to any host, online or local, and **nothing here has been tested on a Raspberry Pi or a BrightSign player**. The project is not yet in a git repository and no environment file exists. Every procedure below is the intended procedure. Steps marked "untested" have not been carried out and should be confirmed against the vendor's current documentation.

For the overall design, see [01 - System Architecture](01-system-architecture.md).

## Deployment shapes at a glance

The application has a server half (Node.js) and a browser half (the sign on the display, and learners' phones). The shapes differ in where the server runs. The online host is the recommended path. The local server is an alternative, kept as a fallback for the case where an online host cannot be used.

| | Online host, recommended (Vercel or any Node.js host) | Fallback: local server on a small PC or Raspberry Pi | BrightSign player |
| --- | --- | --- | --- |
| Where the server runs | On the online host, at a public HTTPS address | On the device behind the display | On the online host, with the player only showing the page. Running the server on the player is an unproven fallback |
| What shows the sign | Any recent browser or player pointed at the public address. The display needs outbound internet access | Chromium in kiosk mode on the same device | The player's HTML widget, on BrightSignOS 9.1 or later |
| How phones reach `/join` | The public address, over the internet from any network | The device's address on the campus network. Works only if the network lets phones on Wi-Fi reach the device. Not reachable on mobile data | The public address |
| `PUBLIC_URL` | The public address | The device's address as phones see it, or unset if the kiosk browser opens that same address | The public address |
| Store | Redis on a platform of short-lived functions such as Vercel, where functions do not share memory. In memory only on one long-running server | In memory. No store account is needed | As for the online host |
| After a restart | A Redis store keeps the phone control state. An in-memory server forgets it, and phones join again | The server starts again with the device. Phone control state is forgotten, and phones join again. Events are fetched afresh | The player reopens the page. See the online host for the rest |
| Fonts | The licensed files must be present where the build runs | Copy the licensed files onto the device before building | As for the online host |
| Starting unattended | The host keeps the server running. The player must reopen the browser by itself | A service starts the server on boot, then the kiosk browser opens | The player's presentation starts on power-up |

Requirements that every shape shares:

- **A recent browser on the display.** Chrome or Chromium 111 or later. A BrightSign player on BrightSignOS 9.0 or earlier cannot show the sign. See [Display players and browser support](research/display-players-and-browser-support.md).
- **Node.js where the server is built and run.** Next.js 15 runs on Node.js 18.18 or later. Building needs Node.js 20 or later, because of the stylesheet tools. The smoke test needs Node.js 22.12 or later. A current long-term support release meets all three. The project does not pin a Node.js or pnpm version.
- **Fonts, the join code and the framing rule are fixed at build time.** The licensed font files must be in `public/fonts` before `pnpm build`, `NEXT_PUBLIC_JOIN_CODE` is built into the browser code and `FRAME_ANCESTORS` is written into the security headers by the build. Changing any of them means building again. The other settings, including `PUBLIC_URL` and `CALENDAR_URL`, are read on the server when a page is requested and take effect when it restarts.
- **A web font licence.** A licence for Replica must be purchased before any production use, in every shape, and one for Polaris Condensed before a theme that uses it (`dme-puncher` or `library`) goes into production.
- **Themes need brand approval.** Only the default theme, `tmu-libraries`, may be shown on a public display as it is. `dme-puncher`, `library` and `acid-rave` need approval from TMU's brand team first, and `acid-rave` a flash analysis as well (see [03 - Sign Display](03-sign-display.md#themes)).
- **Outbound access** from the server to LibCal and, ideally, to the time server.

## Online hosting (recommended)

The recommended path, following the project owner's decision, is to host the application online at a public HTTPS address. The display's browser or player loads that address, and learners' phones reach `/join` over the internet from any network, so whether the campus network lets a phone reach the display does not arise. The provider has not been chosen, and nothing has been deployed or tested online. See [Hosting](decisions/2026-12-03-hosting.md).

What this path needs:

- **A public address,** chosen in advance. The footer QR code carries it, so it should be a stable HTTPS address.
- **An owner for the hosting account,** and for the store account where one is used, who is also the contact when the sign is dark.
- **A display with outbound internet access** and a browser or player recent enough for the sign: Chrome or Chromium 111 or later, or a BrightSign player on BrightSignOS 9.1 or later.
- **The Redis store, on a host of short-lived functions.** Vercel and similar platforms run the application as functions that do not share memory, so phone control must use the Redis store there. That path has never run against a real store and is the critical item to test on the first deployment.
- **A check of the request logs** that the host and the store provider keep, which may include network addresses. See [04 - Phone Control](04-phone-control.md#privacy).
- **A route for emergency alerts.** TMU states that a screen not connected to its Appspace signage system will not display TMU Safe alerts, so a browser or player loading the address on its own would miss them. The recommended shape is for an Appspace-managed player to load the public address as a web page card, so that TMU's alert takeover covers the sign. See [Appspace and emergency alerts](research/appspace-emergency-signage.md).

### On Vercel

The application is a plain Next.js app with no custom server, so no build settings are expected to be needed. These steps have not been carried out.

1. **Create a repository, or deploy from the folder.** Put the project in a git repository and import it into Vercel, or deploy from the project folder with the `vercel` command-line tool.
2. **Add a Redis store.** Add Upstash (Redis) from the Vercel Marketplace and connect it to the project for Production and Preview. This sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` for the project, possibly with a custom prefix (for example `MY_PROJECT_KV_REST_API_URL`); the application finds the prefixed names too. Confirm that both are present after adding the store.
3. **Add the settings.** In the project's environment variable settings, set `PUBLIC_URL` to the public address people will use, and any other settings from the table below that should differ from their defaults.
4. **Arrange the fonts.** The fonts folder is excluded from version control, so a deployment made from the repository will not include the licensed files. How they reach the build is undecided.
5. **Deploy, then test phone control** on the deployed address with a real phone. This will be the first time the Redis path has run.
6. **Check the plans against the volume.** Compare the request and store command figures in [04 - Phone Control](04-phone-control.md#polling-cadence-and-volume) with the current limits of the hosting plan and the store plan. Those limits are not recorded here and must be looked up.
7. **Point the display at the address.** See the notes for the player in use, below.

On Vercel, a change to an environment variable applies to the next deployment, so redeploy after changing one. On Vercel the store is required. Without one, the control route refuses every request, the sign's footer quietly offers the Library's events calendar in place of phone browsing and everything else on the sign carries on working.

### On another Node.js host

Any host that can run a Node.js server and is reachable from the internet can run the application, including a university-run server with a public address. These steps are untested.

1. Install Node.js and pnpm, copy the project to the server and run `pnpm install`.
2. Put the licensed font files in `public/fonts`.
3. Provide the settings, either as environment variables or in a `.env.local` file in the project folder. Set `PUBLIC_URL` to the public address people will use.
4. Run `pnpm build`.
5. Start the server and keep it running with whatever the host provides for that. `pnpm start` listens on port 3200. `pnpm start:host` listens on the port named in `PORT`, or 3000 if none is given, for hosts that assign the port themselves.
6. Put a proxy in front that provides HTTPS.

Points that depend on the host:

- **One instance or several.** One long-running server can use the in-memory store and needs no Redis account. If the host runs more than one instance, or starts and stops instances on demand, add the Redis settings. The code recognizes Vercel, Netlify and hosts built on AWS Lambda and refuses to use memory there. On any other host of that kind, set `CONTROL_STORE=redis` so that a missing store is reported and not papered over.
- **The proxy must pass the host name.** The control route refuses a POST whose `Origin` does not match the `Host` header (or `X-Forwarded-Host`, when present). A proxy that rewrites `Host` without setting `X-Forwarded-Host` would cause every phone request to be refused.
- **The proxy must report the caller's address.** Have the proxy overwrite a header such as `x-real-ip` with the caller's address on every request, and name that header in `CLIENT_ADDRESS_HEADER`. Without this, the per-address rate limits can be dodged. See [04 - Phone Control](04-phone-control.md#what-these-do-not-stop).
- **A self-contained build is available as an option.** Building with `BUILD_STANDALONE=1` set makes Next.js also write a `.next/standalone` folder that runs with `node server.js` and needs no `pnpm install` on the server. The `public` folder and `.next/static` must be copied in beside it. This option has not been tried, and with pnpm on Windows it needs permission to create symbolic links.

## Local run for development

The project uses pnpm. No settings are needed for local development.

```bash
pnpm install
pnpm dev        # development server on port 3200
```

Open `http://localhost:3200` for the sign and `http://localhost:3200/join` for the phone page. To run a production build locally:

```bash
pnpm build
pnpm start      # also on port 3200
```

Locally, with no store settings, phone control keeps its state in the server's memory. It is lost when the server stops. To change settings, copy `.env.example` to `.env.local` and edit it. Files beginning with `.env`, other than the example, are excluded from version control.

`pnpm fonts` copies Replica Bold and Regular and Polaris Condensed Heavy from the shared TMU fonts folder, and Inter with its licence text from the theme designs' fonts folder, into `public/fonts` for development. Both folders are outside the project; `FONTS_DIR` and `THEME_FONTS_DIR` say where they are. Nothing is downloaded.

To look at the themes during development, start the server with `THEME_PREVIEW=1` and open `http://localhost:3200/?theme=dme-puncher`, `?theme=library` or `?theme=acid-rave` (the phone page takes the same parameter; add `&debug=fps` for a frame-rate readout). To run in a theme, set `THEME` instead and restart.

## Fallback: local server on a small PC or Raspberry Pi

This is an alternative to the recommended online host, for the case where one cannot be used. In this shape the device behind the display runs the server and shows the sign in a kiosk browser. Phone control then depends on whether phones can reach the device over the campus network, which is unknown. **None of this has been tested.** The Raspberry Pi commands are taken from Raspberry Pi's own kiosk tutorial and from the tools' standard usage. Treat the examples as starting points.

### What the device needs

![A Raspberry Pi 5 single-board computer seen from above, with its two micro HDMI ports and USB-C power port along the bottom edge and USB and Ethernet ports on the right](assets/raspberryPi5.jpg "A Raspberry Pi 5, one of the devices that could run the fallback.") {width=40%}
*Photo: SimonWaldherr, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Raspberry_Pi_5.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified (cropped and resized).*

- A 64-bit operating system. The lockfile shows that the Next.js compiler has no build for 32-bit ARM Linux, so use the 64-bit Raspberry Pi OS desktop image.
- A Raspberry Pi 4 or 5 is the cautious choice. Raspberry Pi's kiosk tutorial gives a Raspberry Pi 3 with 1 GB of memory as the minimum for running Chromium alone. Whether that is enough to build the application and run the server beside the browser is unknown.
- Chromium, kept up to date. Recent Raspberry Pi OS releases are reported not to install a browser by default, so install it explicitly.
- Node.js 20 or later and pnpm.
- A wired network connection, and an address that does not change: a reserved address or a campus host name.

### Install and build

1. Copy the project to the device and run `pnpm install`.
2. Copy the licensed font files into `public/fonts`. `pnpm fonts` does this from the shared folder if `FONTS_DIR` points to a copy of it that the device can read.
3. Decide the address phones will use, for example `http://<device address>:3200`, and see "How phones reach the device" below.
4. Create `.env.local` from `.env.example`. No store settings are needed: with none present, the server uses the in-memory store.
5. Run `pnpm build`, then `pnpm start` to check that the sign appears at `http://localhost:3200` on the device.

If building on the device is too slow or runs out of memory, the self-contained build described above, made on another 64-bit machine and copied over, is the likely alternative. It is untested.

### How phones reach the device

The footer QR code must carry an address that a learner's phone can open.

- If `PUBLIC_URL` is set, the QR code uses it. It is read on the server when the sign is requested, so a change of address needs a server restart, not a new build. The older name, `NEXT_PUBLIC_PUBLIC_URL`, is still read when `PUBLIC_URL` is not set.
- If neither is set, the QR code uses the address the sign itself was opened with. A kiosk browser opened at `http://localhost:3200` has an address no phone can use, so in that case the footer offers the Library's public events calendar (`CALENDAR_URL`) instead of phone browsing. To turn phone browsing on, either set `PUBLIC_URL` to the device's network address, or open the kiosk browser at that address instead of `localhost`.

This question arises only in this fallback shape: on the recommended online host, phones reach the public address over the internet. Whether phones on campus Wi-Fi are allowed to reach a device on the display's network is not known and must be tested before this fallback is relied on. Many campus networks keep wireless clients apart from other devices. A phone on mobile data cannot reach a private campus address at all. If phones cannot reach the device at a network address set in `PUBLIC_URL`, the sign still works and still shows its QR code to LibCal, but the phone page does not, and the footer would invite learners to something that fails. The sign cannot detect this case: it offers the calendar only when the address is a local one. The address would also be plain HTTP unless a certificate and a proxy are arranged.

The server listens on all of the device's network addresses. If the device has a firewall, port 3200 must be open to the campus network for phones and need not be open any wider.

### Starting the server on boot

On Raspberry Pi OS a systemd service is the usual way to start a program on boot and restart it if it stops. An untested example, with placeholders in angle brackets:

```ini
[Unit]
Description=Library events sign server
Wants=network-online.target
After=network-online.target

[Service]
User=<account that owns the project folder>
WorkingDirectory=<project folder>
ExecStart=<full path to pnpm> start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Settings are read from `.env.local` in the project folder when the server starts.

### Starting Chromium in kiosk mode

Raspberry Pi's kiosk tutorial starts Chromium from the desktop's autostart file, `~/.config/labwc/autostart`, with these flags:

```bash
chromium http://localhost:3200 --kiosk --noerrdialogs --disable-infobars --no-first-run --enable-features=OverlayScrollbar --start-maximized &
```

| Flag | Purpose, as the tutorial describes it |
| --- | --- |
| `--kiosk` | Full screen with no browser controls |
| `--noerrdialogs` | Suppresses error dialogs |
| `--disable-infobars` | Hides notification bars |
| `--no-first-run` | Skips the first-run set-up |
| `--enable-features=OverlayScrollbar` | Scroll bars appear only when needed |
| `--start-maximized` | Starts at full size |

Two things the tutorial does not cover matter for this sign:

- **The browser must not start before the server.** If Chromium opens the address before the server is listening, it shows its own error page and stays there. Start the browser from a small script that waits for the server first. An untested sketch:

  ```bash
  #!/bin/sh
  # wait until the sign's server answers, then open the sign full screen
  until curl --silent --fail --output /dev/null http://localhost:3200/api/time; do sleep 2; done
  chromium http://localhost:3200 --kiosk --noerrdialogs --disable-infobars --no-first-run --start-maximized
  ```

- **The display must be rotated in the operating system**, so that the browser itself sees a portrait page. If only the panel is turned, the sign draws its landscape layout on its side.

Also switch off screen blanking in the operating system's settings. The tutorial describes an overlay file system, set through `raspi-config`, that protects the storage card if power is cut. With it switched on, nothing written after that point survives a restart, including updates and new builds, so switch it off before changing anything.

### What a restart does

- The service starts the server again. The build is identified by the id Next.js writes once per build, which a restart does not change, so a restart does not make the sign reload.
- Phone control state is forgotten. A connected phone shows "Join again to keep browsing." and offers "Rejoin".
- Events are fetched afresh. If the network is not ready when the first page is drawn, the sign shows the bundled sample, without saying so, and corrects itself at its next refresh. The server asks LibCal again 30 seconds after a failure, and the sign asks the server every `EVENTS_REFRESH_SECONDS` (five minutes by default).
- A Raspberry Pi without a clock battery starts with the wrong time until the operating system has synchronized it. The clock on the sign is corrected by the time route. The server's own decisions use the device's clock.

## BrightSign players

**Nothing has been tested on a BrightSign player.** The points below come from BrightSign's documentation, summarized in [Display players and browser support](research/display-players-and-browser-support.md).

- **Use the player to show the online address.** The player's HTML widget loads the public address of the recommended online host. This is the only BrightSign shape that should be planned on, and the player needs outbound internet access.
- **The operating system must be 9.1 or later.** BrightSignOS 9.1 carries Chromium 120 and 10.0 carries Chromium 148. BrightSignOS 9.0 and 8.5 carry Chromium 87, which cannot show the sign. Check the version on the player before anything else.
- **Rotate in the player, not only the panel.** BrightSign documents a rotation setting applied when the HTML widget is created, which gives the page portrait dimensions. The sign picks its layout from what the browser reports.
- **Recovery is the player's job.** A BrightSign player restarts its presentation after power loss. If the network or the server is unreachable at that moment, what the widget shows and whether it retries are not known and must be tested. The sign's own recovery, described under "Unattended running", works only once the page has loaded.
- **Running the server on the player is an unproven fallback.** BrightSignOS 9.1 and 10.0 include a Node.js new enough for Next.js on paper, but BrightSign limits it to JavaScript modules loaded from the storage card, the application cannot be built on the player and no account of a Next.js server running on one was found. Phones would also need to reach the player over the network. Do not plan on this without a trial.
- **Framing.** The player loads the page directly, so the framing rules under "Security headers" do not affect it.

## Settings

Secrets live in the host's environment variable settings, or in `.env.local` on a development machine or a device. They must never be committed to the repository or written into documents. No values are recorded here.

| Name | Default | Purpose | Secret |
| --- | --- | --- | --- |
| `LIBCAL_BASE` | `https://calendar.library.torontomu.ca` | Address of the LibCal site | No |
| `LIBCAL_CALENDAR_IDS` | `8236` | Comma-separated LibCal calendar ids | No |
| `CAROUSEL_SECONDS` | `20` | Seconds each event is featured while no phone is driving. Range 4 to 120 | No |
| `IDLE_SECONDS` | `30` | Seconds of quiet from the phones before the sign takes over again. Range 5 to 600 | No |
| `POLL_IDLE_SECONDS` | `3` | Seconds between the sign's checks for phones while none is connected. Range 1 to 60 | No |
| `TIME_API_URL` | `https://timeapi.io/api/v1/time/current/utc` | Open time server. See [02 - Events Data](02-events-data.md#the-time-route) for accepted formats | No |
| `NEXT_PUBLIC_JOIN_CODE` | `TMULIB` | The join code shown on the sign. Use four to six letters or digits. Fixed at build time | No. It is printed on the sign |
| `PUBLIC_URL` | The address the sign was loaded from | Address the footer QR code and instructions point to: an `http` or `https` address, of which only the scheme, host and port are used. Read on the server when the sign is requested, so a change needs a restart and not a new build. If it is unset and the sign was loaded from a local address, the footer offers the events calendar instead | No |
| `NEXT_PUBLIC_PUBLIC_URL` | None | Older name for `PUBLIC_URL`, still read, also at request time. `PUBLIC_URL` wins when both are set | No |
| `EVENTS_REFRESH_SECONDS` | `300` | How long the server keeps the list from LibCal, and how often the sign and the phone page ask for it again. Range 30 to 3600. See [02 - Events Data](02-events-data.md#refresh-and-caching) | No |
| `CALENDAR_URL` | `LIBCAL_BASE` followed by `/calendar/events`, so `https://calendar.library.torontomu.ca/calendar/events` by default | The Library's public events calendar, which the footer offers when phone browsing is not available and the error pages point to. An `http` or `https` address. Read on the server on each request | No |
| `FRAME_ANCESTORS` | Empty | The `https` origins, separated by spaces, that may show the sign inside a frame, such as Appspace's framed Web View card. Anything that is not an `https` origin is ignored. Empty means only this site may frame the sign. Fixed at build time | No |
| `CONTROL_STORE` | Automatic | `memory` keeps phone control state in the server's memory, for one long-running server. `redis` requires the Redis settings and switches phone control off if they are absent. Unset, the store is chosen automatically. See "The store" | No |
| `KV_REST_API_URL` | None | REST address of the Redis store | No, but keep it with the token |
| `KV_REST_API_TOKEN` | None | Access token for the Redis store | **Yes** |
| `UPSTASH_REDIS_REST_URL` | None | Alternative name for the store address, used if the `KV_` name is absent | No, but keep it with the token |
| `UPSTASH_REDIS_REST_TOKEN` | None | Alternative name for the store token | **Yes** |
| `<prefix>_KV_REST_API_URL`, `<prefix>_KV_REST_API_TOKEN` | None | The same two settings with a custom prefix, as the Vercel Marketplace integration can add them. Used only if the unprefixed names are absent. The read-only token is never used | The token: **Yes** |
| `CONTROL_SECRET` | The store token, or a random key per process when there is no store | Key that signs the pass a phone receives. Optional. Use a long random string | **Yes** |
| `GA_MEASUREMENT_ID` | None (off) | Optional usage statistics: the id of a Google Analytics 4 web stream, `G-` followed by letters and digits. When set, the phone page, and only the phone page, loads Google's tag and reports the events listed in [04 - Phone Control](04-phone-control.md#usage-statistics). Anything that is not a GA4 id is ignored, with a line in the server log. Read on the server when the phone page is requested, so a restart, not a new build, turns it on or off. Needs a privacy review before use | No. It is visible in the phone page |
| `GA_STORE_COOKIES` | Off | `1` or `true` lets Google Analytics set its cookies (analytics storage granted). Off: no cookies, cookieless measurements only. Has no effect without `GA_MEASUREMENT_ID`. Read at request time, like it. Needs a privacy review before it is turned on | No |
| `THEME` | `tmu-libraries` | The sign's look: `tmu-libraries`, `dme-puncher`, `library` or `acid-rave` (see [03 - Sign Display](03-sign-display.md#themes)). Read on the server when a page is requested, so a restart, not a new build, changes it; a sign already showing switches within a few seconds. An unknown value falls back to `tmu-libraries`, with a warning in the server log. Only `tmu-libraries` is cleared for public display; the others need brand approval first | No |
| `THEME_PREVIEW` | Off | `1` lets `?theme=<id>` on a page's address show that page in another theme, for screenshots and design review. Off: the parameter is ignored, so an address cannot restyle the sign. Leave it off on a public display | No |
| `TOUCH` | Off | `1` when the sign's display is a touchscreen: a tap on a row features that event (through the control route, so phones see it and the sign takes over again after `IDLE_SECONDS`), and a tap on the featured event's "Sign up" tile opens a sheet with a large QR code for finishing the sign-up on the learner's own phone. Off: nothing on the sign can be tapped and the control route refuses the sign's tap request. Read at request time, like `THEME`. See [the decision record](decisions/2026-12-04-touch-and-direct-sign-up.md) | No |
| `MOTION` | `full` | How much the sign and the phone page move: `full`, `reduced` (no sliding or sweeping, brief fades only, no countdown or ping animation) or `off` (nothing moves). The device's own reduced-motion setting is always honoured as `reduced`. Read at request time, like `THEME`. See [03 - Sign Display](03-sign-display.md#animation-and-motion) | No |
| `CLIENT_ADDRESS_HEADER` | None | Off Vercel, the request header in which a proxy reports the caller's address, for example `x-real-ip`. Used only for rate limits | No |
| `PORT` | 3000 | The port `pnpm start:host` listens on. `pnpm start` and `pnpm dev` always use 3200 | No |
| `BUILD_STANDALONE` | Off | Set to `1` when building to also produce the self-contained server. Untested | No |
| `FONTS_DIR` | `../../source/assets/fonts`, relative to the project folder (see `scripts/fonts.mjs`) | Used only by `pnpm fonts`, to find the licensed font files (Replica Std, Polaris Condensed) | No |
| `THEME_FONTS_DIR` | `../multiuserInformationBoard/docs/themes/fonts`, relative to the project folder | Used only by `pnpm fonts`, to find the open licence fonts the themes use (Inter) and their licence texts | No |
| `CHROME_PATH` | A standard Chrome location on Windows | Used only by the smoke test, to find Chrome | No |
| `SMOKE_GA` | None | Used only by the smoke test: `1` runs the usage statistics checks against a server started with a made-up `GA_MEASUREMENT_ID` | No |
| `SMOKE_NO_PUBLIC_URL` | None | Used only by the smoke test: the address of a second server started without `PUBLIC_URL` and without `THEME_PREVIEW`, to check the calendar footer and that `?theme=` is ignored; start it with `MOTION=off` to check that nothing moves | No |
| `SMOKE_THEME_PREVIEW` | None | Used only by the smoke test: `1` when the server under test runs with `THEME_PREVIEW=1`, to screenshot every theme in portrait and landscape | No |
| `NEXT_DIST_DIR` | `.next` | The folder a build is written to and served from. Used for a test build beside a running server. Set it for both the build and the start | No |

A timing setting that is out of range or not a number is ignored in favour of its default.

The application also reads values that a host sets by itself: `VERCEL`, `NETLIFY` and `AWS_LAMBDA_FUNCTION_NAME` (to recognize a platform of short-lived instances) and `VERCEL_GIT_COMMIT_SHA` or `VERCEL_DEPLOYMENT_ID` (to identify the build). These should not be set by hand. Anywhere else, the build is identified by the build id that Next.js writes once per build, which stays the same across restarts. `FONT_FACES` and `FONT_FILES` are produced by the build configuration and are not settings.

## The store

Phone control keeps one small record and some short-lived counters in a store. Which store is used depends on how the application runs, not on who hosts it.

| How the application runs | Store | Why |
| --- | --- | --- |
| One long-running server: a development machine, a small PC, a Raspberry Pi or a single campus server | In memory | Every request reaches the same process, so its memory is shared by all of them |
| Short-lived or multiple instances: Vercel and similar platforms, or several servers behind a load balancer | Redis over REST | Instances do not share memory. Without a shared store, phones would appear and disappear at random |

The choice is automatic. If the Redis settings are present, Redis is used. If they are absent and the code recognizes a platform of short-lived instances, the control route refuses every request, the sign's footer quietly offers the events calendar and everything else on the sign carries on working. Otherwise memory is used. `CONTROL_STORE` overrides the automatic choice.

The Redis store is reached over its REST interface. No Redis client library is used. The record for a sign clears itself 24 hours after its last write, so nothing needs routine maintenance. Changing the join code starts a fresh record. Details are in [04 - Phone Control](04-phone-control.md#the-store-and-its-two-modes).

In memory, the record lasts until the server stops. Nothing in it grows without limit: the record holds one entry for each connected phone, and entries for phones that have gone are removed at the sign's next check. Rate-limit counters that have expired are cleared once a minute. This comes from reading the code. Memory use over weeks has not been measured.

Unverified: the Redis code has never run against a real store.

## Unattended running

A sign is left on with nobody watching it, so the application is written to recover by itself. A failure is no concern of the learners walking past, so the sign never announces one: it falls back quietly to something still useful, the Library's public events calendar (`CALENDAR_URL`). See [03 - Sign Display](03-sign-display.md#when-something-fails).

| Situation | Behaviour |
| --- | --- |
| A page fails while drawing | The sign becomes a branded poster with a large QR code for the events calendar. The phone page shows a "See all workshops and events" link to the calendar. Neither mentions a failure. Both ask the server every 30 seconds and reload quietly once it answers. `error.tsx` covers a page, and `global-error.tsx` covers a failure in the layout itself |
| A new build is deployed | The control route reports the build id of the server that answered. A sign that sees it change reloads itself at its next check, only once the server answers. To prevent a reload loop it does so at most once every five minutes |
| The server restarts without a new build | The sign carries on. The build id does not change, so there is no reload. With the in-memory store, phones join again |
| The sign is opened on a local address with no `PUBLIC_URL` | The footer shows the calendar QR code in place of phone browsing |
| LibCal cannot be reached | The server serves the bundled sample, and the sign shows it without comment. The server asks LibCal again after 30 seconds. A sign that already has events keeps them if its own refresh fails |
| The time server cannot be reached | The server's clock is used, then the display's clock |
| The control route fails | After two missed requests in a row, the footer shows the calendar QR code in place of phone browsing. The sign keeps checking at the idle interval and returns to phone browsing once the route answers |
| A request stalls | Every request has a time limit, so one stalled connection cannot stop the sign |

Time limits in the code:

| Request | Limit |
| --- | --- |
| The sign and the phone page to this application's routes | 8 seconds |
| The server to LibCal | 8 seconds |
| The server to the time server | 4 seconds |
| The server to the store | 4 seconds |

Limits of this recovery:

- The new-build reload depends on the sign reaching the control route and on the browser allowing session storage. If session storage is unavailable, the sign does not reload itself.
- The application can only recover once its page has loaded. If the browser opens the address while the server or the network is down, the browser shows its own error page, which does not retry. The same can happen if the sign reloads itself at a moment when the server cannot be reached. The player set-up must cover this: a start-up script that waits for the server, a browser that is restarted on a schedule or a player that retries by itself.

Not covered by the application: keeping the browser open and full screen, restarting the player after a power cut, rotating the display and network sign-in for the display. These belong to the player set-up. The sections above give notes for a Raspberry Pi and a BrightSign player. The player has not been chosen.

## Security headers

Set for every response in `next.config.ts`, except the content security policy of the phone page, which `src/middleware.ts` sends (see below).

| Header | Value in production | Effect |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; scripts and styles from this site plus inline; images from this site, `data:` and any `https:` source; fonts and connections from this site only; no plug-in objects; forms and base address limited to this site; framing (`frame-ancestors`) limited to this site plus any origins in `FRAME_ANCESTORS`. On the phone page only, while `GA_MEASUREMENT_ID` is set: scripts also from `https://www.googletagmanager.com`, and connections also to `https://*.google-analytics.com`, `https://*.analytics.google.com` and `https://*.googletagmanager.com` | Nothing is loaded from other sites except event images, which LibCal serves from its own hosts, and Google Analytics on the phone page when it is on |
| `X-Content-Type-Options` | `nosniff` | Browsers do not guess content types |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Other sites receive at most this site's origin, never the full address |
| `X-Frame-Options` | `SAMEORIGIN`, sent only when `FRAME_ANCESTORS` is empty | Other sites cannot embed the pages |
| `Permissions-Policy` | Camera, microphone and geolocation switched off | The pages cannot request these |

The phone page's policy is sent per request because the analytics setting is read per request, so that a restart turns analytics on or off. A header written into the build cannot follow it. The build-time rule in `next.config.ts` therefore leaves out `/join`, and `src/middleware.ts`, which runs for the two pages (`/` and `/join`, never the API routes the sign polls) and sends a policy on `/join` only, sends the same build-time policy there, adding the Google Analytics hosts only while analytics is on. The two rules never cover the same page, so no response carries two policies (a browser would apply both and block the script). The sign's policy never names Google. The reasons are in [the usage statistics decision](decisions/2026-12-03-usage-statistics.md#the-security-policy).

Inline scripts and styles are allowed because the framework needs them to start a page. In development the policy is looser, to allow hot reloading. Both pages also ask search engines not to index them.

To show the sign inside another system's frame, such as Appspace's framed Web View card, set `FRAME_ANCESTORS` to that system's `https` origin (several may be given, separated by spaces) and build again. The origin is then added to `frame-ancestors`, and `X-Frame-Options` is left out, because it cannot name another site and modern browsers obey `frame-ancestors` in its place. The exact origin Appspace frames from has not been confirmed, and framing has not been tested. A kiosk browser and a BrightSign HTML widget load the page directly and are not affected.

## Testing and quality gates

```bash
pnpm typecheck      # TypeScript, strict mode, no output
pnpm lint           # ESLint with the Next.js rules
pnpm smoke          # end-to-end check against a running copy
```

The smoke test (`scripts/smoke.mjs`) needs the application to be running and Chrome to be installed. It accepts a base address and an output folder, defaulting to `http://localhost:3200` and `smoke-out`. The server under test must have `PUBLIC_URL` set to an address that is not a local one, as a real sign would. The name need not resolve, because the test only reads the address from the QR code:

```bash
PUBLIC_URL=http://events-signage.test pnpm dev     # or pnpm build, then pnpm start with the same setting
node scripts/smoke.mjs http://localhost:3200 smoke-out
```

It opens the sign and a phone page in headless Chrome and runs these checks:

- The sign reaches the control route, features an event with its address, draws both QR codes, sends them in the server-rendered page and loads the logo. The phone link uses the public address.
- The clock source is reported, and the list is the next four events from now.
- Seven display sizes each fill the display with four rows, nothing cut off and the line joined.
- A phone joins and is counted. Bad requests and another site's requests are refused with the expected status codes. Made-up phones are not counted.
- Picking, Next and the filter reach the sign. The phone's "Sign up" link goes straight to the event's registration section on LibCal. The filter clears when the phone leaves. The sign logs no console errors.
- Touch, when the server runs with `TOUCH=1`: every row is a button at least 44 CSS pixels high; tapping a row features that event, the control route reports it and the carousel holds it; a phone that joins shows it; the "Sign up" tile opens the sign-up sheet with a QR code for the event's registration and focus on "Done"; "Done" closes it. Without `TOUCH`, one check that nothing on the sign can be tapped and that the route refuses a tap.
- Failures are quiet: when the control route stops answering, the footer shows the calendar QR code and returns to phone browsing when it answers again. The error pages of the sign and of the phone page point to the calendar and use no failure wording.
- No request goes to Google: the phone page has the sign's security policy and its privacy line says it keeps no record. Neither the sign (its error screens included) nor the phone page asks any Google host for anything.
- Themes and motion: the sign and the phone page carry the theme and motion level the control route reports (`<html data-theme>` and `data-motion`), a theme header sent by a browser is ignored, `?theme=` is ignored (unless the run is a preview run, below), every theme's text meets AA contrast (one check per theme, the same measurement as `pnpm contrast`) and `data-motion=off` stops every animation.

Three more checks run when `SMOKE_NO_PUBLIC_URL` names a second server started on the same machine with `PUBLIC_URL` and `THEME_PREVIEW` unset, for example `http://localhost:3211`. They confirm that a sign on a local address offers the events calendar in its footer, that `?theme=` cannot restyle it, that (started without `TOUCH`) nothing on it can be tapped and its route refuses a tap and, if that server was started with `MOTION=off`, that it carries `data-motion=off` and nothing on it moves (saved as `motion-off-portrait.png`). Without it, those checks are skipped and are not counted.

**Theme screenshots.** Start the server with `THEME_PREVIEW=1` and run the test with `SMOKE_THEME_PREVIEW=1`. It then opens the sign in every theme found in the stylesheet, in portrait and in landscape, checks that each fills the display with nothing cut off and the line joined, and saves `theme-<id>-portrait.png` and `theme-<id>-landscape.png`; these checks take the place of the `?theme=` check. With `TOUCH=1` it also checks, in every theme and every display shape, that a finger at the middle of each row and of the "Sign up" tile lands on its button. It then opens the phone page in every theme and checks that it is drawn in that theme with its header and heading and no sideways scroll (`phone-theme-<id>.png`). With both extras and `TOUCH=1` the run had 100 checks on December 4, 2026:

```bash
TOUCH=1 THEME_PREVIEW=1 PUBLIC_URL=http://events-signage.test pnpm start
MOTION=off pnpm exec next start -p 3211        # second server: no PUBLIC_URL, no THEME_PREVIEW, no TOUCH
SMOKE_THEME_PREVIEW=1 SMOKE_NO_PUBLIC_URL=http://localhost:3211 node scripts/smoke.mjs http://localhost:3200 smoke-out
```

**Contrast on its own.** `pnpm contrast [baseUrl]` prints the ratio of every text role in every theme, over the hardest part of any background, and fails below 4.5:1 for body text (3:1 for large text). The pairs it checks are listed in `packages/prototype-theme/contrast-pairs.json`.

The usage statistics are checked in an opt-in run. Start a server with a made-up measurement id, then run the test with `SMOKE_GA=1`:

```bash
GA_MEASUREMENT_ID=G-TEST123 PUBLIC_URL=http://events-signage.test pnpm start
SMOKE_GA=1 node scripts/smoke.mjs http://localhost:3200 smoke-out
```

It runs the same checks, except that the two on the phone page's policy and its requests to Google are replaced by ten others (58 in all), and the privacy line must now mention anonymous usage statistics. The ten: the phone page's policy allows the Google Analytics hosts, once, and the sign's does not; the Google tag loads on the phone page; advertising consent is denied, Google signals are off and the address reported has no query; `phone_join`, `phone_pick_event` (from the list and with Next), `phone_filter` and `phone_session_end` are sent with the expected parameters; and nothing queued or sent for Google contains the pass, the guest label or the join code. The sign must still make no request to a Google host. In both runs, every request to a Google host is answered by the test itself with an empty response and Chrome is told those hosts do not exist, so nothing ever reaches Google. The events are read from the page's own queue for the Google tag, which holds exactly what the tag would send.

To test a build while another server is already running from the same project folder, set `NEXT_DIST_DIR` (for example to `.next-verify`) for both the build and the start, so the test build is written beside the running one instead of over it. A build into another folder also rewrites `tsconfig.json` and `next-env.d.ts` to point at that folder, so restore both afterwards.

It saves screenshots to the output folder and exits with a failure code if any check fails. Points to know:

- It drives the sign it is pointed at: it joins, picks events, sets a filter and, with `TOUCH=1`, taps the sign. Do not point it at a sign that is on public display.
- Two checks expect event addresses on the default LibCal site.
- It looks for Chrome in a standard Windows location. On any other system, set `CHROME_PATH`.
- It tests a current desktop Chrome. It says nothing about an older browser on a player.
- [The code audit](audits/2026-12-03-code-audit.md#quality-gates) records the smoke test, which then had 30 checks, as passing all of them with the in-memory store. It has not been run against a deployment or on a device.

There are no unit tests and no automated pipeline yet. The archived WebSocket version in `archive/thirdwave/` is excluded from type checking and lint. Code conventions are in [06 - Coding Standards](06-coding-standards.md), and findings from review are in [the code audit](audits/2026-12-03-code-audit.md).

## Pre-launch checklist

Hosting and the player:

- [ ] Choose the online host and the public HTTPS address, name the owner of the hosting account (and the store account, where one is used) and settle the other open questions in [Hosting](decisions/2026-12-03-hosting.md).
- [ ] Confirm how the sign receives emergency alerts: run it inside Appspace, as a web page card on a screen connected to TMU's signage system so that TMU Safe takeovers cover it, or agree an alternative with the digital signage team and Emergency Management before any standalone installation. If the card frames the page, set `FRAME_ANCESTORS` to its origin and build again (see "Security headers"). See [Appspace and emergency alerts](research/appspace-emergency-signage.md).
- [ ] Choose the display, the player behind it and how the player recovers from a restart. Confirm the display has outbound internet access to the chosen host.
- [ ] Confirm the browser on the player is Chrome or Chromium 111 or later. On a BrightSign player, confirm BrightSignOS 9.1 or later. Run the feature check in [Display players and browser support](research/display-players-and-browser-support.md#how-to-check-on-a-real-device).
- [ ] Load the sign on the real player and compare it with the smoke test's screenshots: layout, orientation, clock, connector line and animation.
- [ ] Confirm the player presents a portrait page to the browser.
- [ ] Cut the power to the player, and to the server if it is local, and confirm the sign returns by itself. Repeat with the network unplugged at start-up.
- [ ] Leave the sign running for several days and check that it is still current and that the server's memory use is steady.
- [ ] Only if a local fallback server is used: confirm that a phone on campus Wi-Fi can open the phone page at the device's address, that the address is fixed and that the footer QR code carries it.
- [ ] If the server sits behind a proxy: confirm the proxy passes the host name and reports caller addresses, and set `CLIENT_ADDRESS_HEADER`.

The application:

- [ ] Put the project in a git repository.
- [ ] Deploy to the host, or build on the device, and confirm the build succeeds with no build settings.
- [ ] Where a Redis store is needed, which includes Vercel and any host of short-lived functions, add it and confirm its two settings are present. Keep the token in the host's settings only. Test phone control against it before relying on it: this is its first run against a real store.
- [ ] Decide whether to set `CONTROL_SECRET` separately from the store token.
- [ ] Set `PUBLIC_URL` to the public HTTPS address of the online host (or, on a local fallback, to an address that phones on the campus network can reach).
- [ ] Choose the join code and the calendars.
- [ ] Test phone control on the deployed address with an iPhone and an Android phone over campus Wi-Fi. Include an older iPhone if one is available.
- [ ] Run the smoke test against the deployment before the sign goes on display.
- [ ] Where requests or store commands are metered, compare the volumes with the current limits of both plans. Adjust `POLL_IDLE_SECONDS` if needed.
- [ ] Confirm how the host reports caller addresses, so that rate limits work as intended.
- [ ] Check whether LibCal requests are cached as expected. See [02 - Events Data](02-events-data.md#refresh-and-caching).
- [ ] Confirm with the LibCal service owner that reading the public list endpoint at this rate is acceptable.
- [ ] Check the retention of request logs kept by the host and the store provider.
- [ ] Only if usage statistics are wanted: complete a privacy review under TMU's policies before setting `GA_MEASUREMENT_ID`, and again before turning on `GA_STORE_COOKIES`. Decide with the reviewers whether the phone page needs a privacy notice or a consent step, which this application does not provide. Then create a Google Analytics 4 property owned by a TMU account, with a web data stream for the phone page's public address. Set the stream's data retention to the shortest period that meets the need and set `GA_MEASUREMENT_ID` to the stream's measurement id, then restart the server. See [04 - Phone Control](04-phone-control.md#usage-statistics).
- [ ] Purchase a web font licence for Replica before production use (TMU's brand team arranges font purchases, tmubrand@torontomu.ca), and for Polaris Condensed if `THEME` will be `dme-puncher` or `library`. The files in the shared TMU fonts folder are for development only.
- [ ] Keep `THEME` at `tmu-libraries` on a public display unless TMU's brand team has approved another theme, and leave `THEME_PREVIEW` off. Choose `MOTION` with the display's location in mind.
- [ ] Decide how the licensed font files reach the build, since the fonts folder is excluded from version control. Locally, `pnpm fonts` copies them from the shared folder.
- [ ] Ask University Relations for a vector version of the logo and review the layout against TMU signage standards.
- [ ] Try the sign on the real display at the real viewing distance, and test the QR codes from where people stand.
- [ ] Test the phone page with a screen reader on a real phone. See [the accessibility audit](audits/2026-12-02-accessibility.md).
- [ ] Review the open questions in [the plan](planning/01-plan.md).
