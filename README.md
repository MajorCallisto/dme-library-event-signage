# Library Events Signage

A proof of concept for a digital sign in the Toronto Metropolitan University (TMU) Libraries. It shows upcoming Library workshops and events from LibCal, each with a QR code and a sign-up address, and learners can scan a code to choose from their own phone what the sign features. It is a Next.js 15 app, produced with an agentic workflow: AI coding agents wrote the code, the tests and the documentation under the direction and review of DME Lab staff. It has only run on a development machine and nothing is deployed.

## Quick start

Needs Node.js 20 or later and pnpm. No settings are required.

```bash
pnpm install
pnpm fonts   # optional: copies Replica and Polaris (shared TMU fonts folder, FONTS_DIR) and Inter (theme designs, THEME_FONTS_DIR); Arial is used without them
pnpm dev     # the sign at http://localhost:3200, the phone page at http://localhost:3200/join
```

## What you get

- **The sign (`/`):** one featured event with its QR code and sign-up address, the next four events that have not ended (one in progress carries a "Happening now" badge) and a clock. It fills any display, portrait first. See [03 - Sign Display](docs/03-sign-display.md).
- **The phone page (`/join`):** a learner joins with the code on the sign, with no account, and picks or filters what the sign features. It is drawn in the sign's theme. "Sign up" opens the event's registration on LibCal directly. See [04 - Phone Control](docs/04-phone-control.md).
- **Touch (optional):** on a touchscreen display, `TOUCH=1` lets a learner tap a row to feature it and tap "Sign up" for a large QR code to finish on their own phone. See [Touch](docs/03-sign-display.md#touch).

## Settings

Every setting has a working default. To change one, copy `.env.example` to `.env.local`, or set it on the host. The full table, including the optional usage statistics for the phone page (`GA_MEASUREMENT_ID`, off by default), is in [05 - Deployment and Operations](docs/05-deployment-and-operations.md#settings).

| Setting | Default | Purpose |
| --- | --- | --- |
| `LIBCAL_CALENDAR_IDS` | `8236` | Comma-separated LibCal calendar ids |
| `CAROUSEL_SECONDS` | `20` | Seconds each event is featured while no phone is driving |
| `NEXT_PUBLIC_JOIN_CODE` | `TMULIB` | The join code printed on the sign. Fixed at build time |
| `PUBLIC_URL` | The address the sign was opened with | The address the phone QR code points to. Read when the page is requested, so a restart, not a rebuild, picks up a change. The older name, `NEXT_PUBLIC_PUBLIC_URL`, is still read if this is unset. When neither is set and the sign is opened on a local address, the footer offers the Library events calendar instead |
| `EVENTS_REFRESH_SECONDS` | `300` | Seconds between refreshes of the events list from LibCal |
| `THEME` | `tmu-libraries` | The sign's look: `tmu-libraries`, `dme-puncher`, `library` or `acid-rave` (animated, experimental). Read when a page is requested, so a restart changes it. Only `tmu-libraries` is cleared for public display; the others need brand approval first, and `acid-rave` a flash analysis as well. See [Themes](docs/03-sign-display.md#themes) |
| `THEME_PREVIEW` | Off | `1` lets `?theme=<id>` on an address preview another theme, for example `/?theme=library`. Leave it off on a public display |
| `MOTION` | `full` | `full`, `reduced` or `off`: how much the sign moves. The device's reduced-motion setting is honoured too |
| `TOUCH` | Off | `1` on a touchscreen display: rows can be tapped to feature an event, and "Sign up" opens a sheet with a QR code for signing up on the learner's own phone. Read when a page is requested |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | None | Redis store for phone control, needed only where instances do not share memory. The token is a secret and stays in the host's settings |

## Test

```bash
pnpm typecheck
pnpm lint
pnpm smoke     # end-to-end checks in Chrome, every theme's contrast included; needs the app running with PUBLIC_URL set
pnpm contrast  # WCAG contrast of every theme's text colours, against a running app
```

Details are in [Testing and quality gates](docs/05-deployment-and-operations.md#testing-and-quality-gates).

## Before production

- [ ] **Buy the font licence.** A web font licence for Replica must be purchased before any production use, and one for Polaris Condensed before the `dme-puncher` or `library` theme is used in production. See [03 - Sign Display](docs/03-sign-display.md#branding).
- [ ] **Keep the default theme on public displays.** `dme-puncher`, `library` and `acid-rave` need approval from TMU's brand team first; `acid-rave` also needs a flash analysis of a recording of the real display (for example with PEAT). See [Themes](docs/03-sign-display.md#themes).
- [ ] **Choose the online host and its owner.** Online hosting at a public HTTPS address is preferred, with a local server as a fallback. The provider, the address, the account owner and the display player are not yet chosen. See [Hosting](docs/decisions/2026-12-03-hosting.md) and [Display players and browser support](docs/research/display-players-and-browser-support.md).
- [ ] **Test phone control with a real store.** An online host of short-lived functions needs the Redis store, which has never run against a real store. See [04 - Phone Control](docs/04-phone-control.md#the-store-and-its-two-modes).
- [ ] **Confirm how emergency alerts reach the sign.** Screens outside TMU's Appspace signage system do not show TMU Safe alerts. See [Appspace and emergency alerts](docs/research/appspace-emergency-signage.md).
- [ ] **Confirm the events source.** Events come from an undocumented LibCal endpoint, to be confirmed with Library systems. See [Events source](docs/decisions/2026-12-02-events-source.md).

The full list is the [pre-launch checklist](docs/05-deployment-and-operations.md#pre-launch-checklist).

## Documentation

| Document | Description |
| --- | --- |
| [00 - Executive Summary](docs/00-executive-summary.md) | Vision, key decisions and status. Start here |
| [01 - System Architecture](docs/01-system-architecture.md) | Components, routes, data flow and where state lives |
| [02 - Events Data](docs/02-events-data.md) | The LibCal endpoint, field mapping, filtering and time handling |
| [03 - Sign Display](docs/03-sign-display.md) | Layout, the featured card, carousel, motion, themes, branding and accessibility summary |
| [04 - Phone Control](docs/04-phone-control.md) | Join flow, the store, protections, privacy and polling volume |
| [05 - Deployment and Operations](docs/05-deployment-and-operations.md) | Deployment shapes, settings, unattended running, testing and the pre-launch checklist |
| [06 - Coding Standards](docs/06-coding-standards.md) | Conventions for the code in this project |
| [07 - API Contracts](docs/07-api-contracts.md) | Request and response shapes, status codes and limits for the three routes |
| [Plan](docs/planning/01-plan.md) | The original goal, scope, open questions and next steps |
| [Decision: events source](docs/decisions/2026-12-02-events-source.md) | Why the public LibCal list endpoint was chosen |
| [Decision: phone control transport](docs/decisions/2026-12-02-phone-control-transport.md) | Why HTTP polling replaced the earlier WebSocket relay version |
| [Decision: time source](docs/decisions/2026-12-02-time-source.md) | Why the sign takes its time from an open time server |
| [Decision: hosting](docs/decisions/2026-12-03-hosting.md) | Why an online host is preferred, the local fallbacks and the questions still open |
| [Decision: usage statistics](docs/decisions/2026-12-03-usage-statistics.md) | Optional Google Analytics on the phone page only, off by default, and its privacy settings |
| [Decision: themes](docs/decisions/2026-12-03-themes.md) | Shared role tokens, three themes chosen on the server with `THEME`, and the `MOTION` setting |
| [Decision: touch and direct sign-up](docs/decisions/2026-12-04-touch-and-direct-sign-up.md) | Touch on the sign behind `TOUCH`, the sign-up sheet, direct links to LibCal registration and what LibCal allows |
| [Theme designs](docs/design/themes/README.md) | The mock-ups the themes come from, with credits and font licences |
| [Research: LibCal data source](docs/research/libcal-data-source.md) | What the LibCal list endpoint offers and how it behaves |
| [Research: display players and browser support](docs/research/display-players-and-browser-support.md) | Which browsers and players can show the sign |
| [Research: Appspace and emergency alerts](docs/research/appspace-emergency-signage.md) | How TMU Safe alerts reach screens and the options for this sign |
| [Audit: accessibility](docs/audits/2026-12-02-accessibility.md) | Evaluation of the sign and phone page against WCAG 2.2 level AA |
| [Audit: code](docs/audits/2026-12-03-code-audit.md) | Review of the code for defects and risks, with resolutions |
