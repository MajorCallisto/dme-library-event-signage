# 00 - Executive Summary

Library Events Signage is a proof of concept for a digital sign in the Toronto Metropolitan University (TMU) Libraries. It shows upcoming Library workshops and events and gives every learner who walks past a one-step way to sign up. It was produced with an agentic workflow: AI coding agents wrote the code, the tests and this documentation under the direction and review of DME Lab staff.

This document summarizes the vision, what has been built, the main decisions and what is still unverified. It reflects the code as of December 3, 2026.

![The current Library events screen: a portrait display on a tiled column beside the Technology Assistance desk, showing a blue "What's on at TMU Libraries" list of seven workshops with their dates and times, and one QR code with the address of the Library's workshops page](assets/tmuLibrarySignage_existing.png "**Before.** The current screen: a list of workshops and one QR code to the Library's workshops page.")
![The same display showing this prototype's sign: the TMU Libraries lock-up with the date and time at the top, a featured event with its own QR code, sign-up button and address, a list of four upcoming events with dates on gold tiles, and a blue footer inviting learners to browse on their phone](assets/tmuLibrarySignage_dmeModel.png "**After.** This prototype: a featured event with its own QR code, four upcoming events and phone browsing.")
*The same Library display before and after. The after image is a mock-up: the prototype has not been installed on a display.*
*Photos: Christopher Lewis, used with permission. Both images augmented with ChatGPT.*

## Vision

A learner walking past the sign should be able to see what is coming up and act on it at once: scan a QR code or read a short address, and arrive on the LibCal page for that event, where they register with their name and TMU email address.

The sign needs no attention from staff. Events come straight from the Libraries' LibCal calendar, so an event added or changed in LibCal appears on the sign within minutes. Nobody maintains a second list.

A learner can also browse from their own phone. Scanning a code in the footer opens a phone page that shows the same list. Whatever they pick is featured on the big screen, and the sign-up link opens the event's LibCal registration on their phone. On a touchscreen display a learner can also tap the sign itself. No account or login is needed to do this.

## What exists today

One small web application, built with Next.js 15, React 19, TypeScript and Tailwind CSS 4. It has no custom server and does not depend on a particular host. The preferred deployment is an online host, such as Vercel or any Node.js host, at a public HTTPS address: the display's browser or player loads that address and learners' phones reach the phone page over the internet. The host has not yet been chosen. Running the server on a device behind the display, such as a small PC, a Raspberry Pi or a BrightSign player, remains a documented fallback. See [Hosting](decisions/2026-12-03-hosting.md).

| Part | What it does | Detail |
| --- | --- | --- |
| The sign (`/`) | A featured event with a QR code and sign-up address, a list of four upcoming events, a clock and a footer inviting people to browse on their phone | [03 - Sign Display](03-sign-display.md) |
| Events feed (`/api/events`) | Reads LibCal calendar 8236, "TMU Libraries Workshops", every five minutes by default (`EVENTS_REFRESH_SECONDS`), with a bundled sample as a fallback | [02 - Events Data](02-events-data.md) |
| Time (`/api/time`) | Takes the time from an open time server, so the sign does not depend on the clock of the player behind the display | [02 - Events Data](02-events-data.md#the-time-route) |
| Phone page (`/join`) and control route (`/api/control`) | Lets a phone join with the code on the sign, pick an event, step through events and filter the list | [04 - Phone Control](04-phone-control.md) |
| Smoke test | An end-to-end script that drives the sign and a phone page in Chrome, checks that failures stay quiet, checks every theme's contrast and, with touch on, taps the sign. 100 checks with a second server on a local address, theme previews and touch on | [05 - Deployment and Operations](05-deployment-and-operations.md#testing-and-quality-gates) |

The sign is liquid: it fills whatever display it is on. Portrait 1080 x 1920 is the primary layout and a landscape display gets two columns.

```stattiles
caption: Key figures, as recorded in the documents linked from the table above
100 | Checks in the smoke test with a second local server, theme previews and touch on
5/minutes | Default interval between LibCal reads
111 | Lowest Chrome or Chromium version for the display
0 | Accounts or logins a phone needs to browse the sign
```

## Key decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Events source | LibCal's public JSON list endpoint (`ajax/calendar/list`) for calendar 8236, read without a key | It is the endpoint the public calendar page itself calls, so it works today with no credentials. It is not HTML scraping and not the authenticated LibCal API. It is undocumented and could change, so a bundled sample is shown if it fails. The feed marks the sample, but the sign shows it without comment. See [the decision record](decisions/2026-12-02-events-source.md) |
| Sign-up path | A QR code and a plain-text address to the event's own LibCal page; on the phone, a link straight to the event's registration section on LibCal | LibCal already handles registration and seat counts. LibCal cannot be shown inside this application's pages, and registering from here would need LibCal API credentials and a privacy review. The sign stores no registrations. See [the decision record](decisions/2026-12-04-touch-and-direct-sign-up.md) |
| Touch | Off by default. `TOUCH=1` on a touchscreen display lets a learner tap a row to feature it (the same path as a phone pick) and tap "Sign up" for a sheet with a large QR code, so the sign-up itself happens on the learner's own phone | Nothing personal is ever typed on a shared public screen. With touch off the sign is unchanged pixel for pixel. See [the decision record](decisions/2026-12-04-touch-and-direct-sign-up.md) |
| Phone control transport | Plain HTTP polling of one route, backed by a small Redis store | It runs as an ordinary Next.js app with no socket server, on a hosting platform or on a single local server. On one long-running server the store can be the server's own memory. The cost is up to about a second of delay. It replaced an earlier WebSocket relay version. See [the decision record](decisions/2026-12-02-phone-control-transport.md) |
| No login | A phone joins with the code printed on the sign and nothing else | Nothing that identifies a person is collected on a public screen. Real sign-in stays with LibCal. The code is a doorway, not a lock: all a phone can do is choose which public event is featured |
| Liquid layout | Every size is a fraction of the display, in "design pixels" | One build fits a 1080 x 1920 panel, a 4K portrait panel and a landscape display with no settings |
| Time source | An open time server, then the server's clock, then the display's clock | Signage players often have unreliable clocks, and the "not started yet" rule depends on the time. See [the decision record](decisions/2026-12-02-time-source.md) |
| Branding | TMU Blue and TMU Gold, black or white type, the official TMU Libraries lock-up, Replica Std with Arial as the fallback | Follows the brand with what is licensed today. Replica Std is licensed and is not supplied, so the sign currently renders in Arial |
| Hosting | Online hosting preferred: Vercel or any Node.js host at a public HTTPS address, with the display's browser or player loading that address. Provider not yet chosen. A local server on a small PC or Raspberry Pi, or a BrightSign player running Node.js, remains a documented fallback | The project owner's decision. Phones reach the phone page over the internet from any network, so campus network reachability between a phone and the display stops being a question, and nothing behind the display needs maintaining. On an online host of short-lived functions the phone control store must be Redis. The code stays host-neutral so the fallbacks remain open. See [the decision record](decisions/2026-12-03-hosting.md) |
| Themes | Four looks chosen with `THEME` when a page is requested: `tmu-libraries` (default, the brand look), `dme-puncher`, `library` and `acid-rave` (animated, experimental). Components use shared role tokens; `MOTION` sets how much moves | One build serves every look and a restart switches it. The default is unchanged pixel for pixel, and every theme's text is checked for AA contrast. The others need brand approval before public display. See [the decision record](decisions/2026-12-03-themes.md) |
| Usage statistics | Optional Google Analytics 4 on the phone page only, off unless `GA_MEASUREMENT_ID` is set. Advertising consent always denied, no cookies by default and no personal data in any event | The project owner asked to be able to track phone connections. The sign is never measured, because a display left running would swamp the figures. A privacy review under TMU's policies is required before it is switched on. See [the decision record](decisions/2026-12-03-usage-statistics.md) |
| Browser floor | Chrome or Chromium 111 or later on the display. iOS 16.4 or later, or a current Chrome, on phones | Set by Tailwind CSS 4. A BrightSign player needs BrightSignOS 9.1 or later. Earlier releases carry Chromium 87 and cannot show the sign. See [the research](research/display-players-and-browser-support.md) |

## Current status

Built and working locally, according to the project's own test records:

- The sign, the phone page and all three routes.
- The smoke test, which [the code audit](audits/2026-12-03-code-audit.md#quality-gates) records as passing all 30 checks it then had, with the in-memory store. It has since grown to 40 checks (41 with the optional second server), with an opt-in run of 48 checks for the optional usage statistics.
- An accessibility evaluation of the sign and the phone page. See [the audit](audits/2026-12-02-accessibility.md).

Not yet done or not yet verified:

- **Nothing is deployed.** The application has only run on a development machine, in desktop Chrome.
- **The online host is not yet chosen.** Online hosting is the preferred direction, but the provider, the public address and who owns the hosting account are still to be decided. See [Hosting](decisions/2026-12-03-hosting.md).
- **The Redis path has never run against a real store.** On an online host of short-lived functions phone control must use the Redis store, so this is the critical untested item. It is written to the store's REST interface, and all testing so far used the in-memory fallback. Phone control must be tested on the first online deployment.
- **Request logs at the host and the store have not been reviewed.** They may include network addresses, and their retention terms are a privacy item to check before launch.
- **Only if a local fallback is used:** whether phones on campus Wi-Fi can reach a server on a device behind the display is unknown. Phone control would depend on it. The sign itself would not.
- **The project is not yet in a git repository** and no environment file exists.
- **Host and store plan limits have not been checked.** The sign and each connected phone poll continuously. Where requests or store commands are metered, the volumes in [04 - Phone Control](04-phone-control.md#polling-cadence-and-volume) must be compared with the current terms of the hosting plan and the store plan before a sign is left running.
- **Not tested on the real display or player**, at the real viewing distance, on real phones over campus Wi-Fi or with a screen reader on a phone.
- **How often LibCal is asked on an online host** has not been measured. The server keeps the list in memory for the refresh interval, but a host that runs several instances keeps one copy in each. See [02 - Events Data](02-events-data.md#refresh-and-caching).
- **Brand review** with University Relations has not taken place.
- **How the sign receives emergency alerts is not settled.** TMU states that a screen not connected to the campus signage tool (Appspace) will not display TMU Safe alerts. The recommended path is to run the sign as a web page card on an Appspace-managed screen, to be confirmed with the digital signage team and Emergency Management. See [Appspace and emergency alerts](research/appspace-emergency-signage.md).

> WARNING: NOT YET TESTED ON HARDWARE
> Nothing has been tested on a Raspberry Pi or a BrightSign player. Which players can show the sign has been worked out from vendor documentation only. On an online host the display needs only a browser or player recent enough for the sign and outbound internet access. See [Display players and browser support](research/display-players-and-browser-support.md).

> IMPORTANT: FONT LICENCE
> The typeface is not licensed for production. Replica Bold and Regular are available from the shared TMU fonts folder for development (`pnpm fonts` copies them in), and the sign uses Arial without them. A web font licence for Replica must be purchased before any production use. TMU's brand team arranges font purchases (tmubrand@torontomu.ca). How the licensed files reach the host is undecided.

A full pre-launch checklist is in [05 - Deployment and Operations](05-deployment-and-operations.md#pre-launch-checklist).

## Document index

### Core documents

| Number | Name | Description | Link |
| --- | --- | --- | --- |
| 00 | Executive Summary | Vision, key decisions and status (this document) | [00-executive-summary.md](00-executive-summary.md) |
| 01 | System Architecture | Components, routes, data flow and where state lives | [01-system-architecture.md](01-system-architecture.md) |
| 02 | Events Data | The LibCal endpoint, field mapping, filtering, time handling and the time route | [02-events-data.md](02-events-data.md) |
| 03 | Sign Display | Layout, the design-pixel unit, the featured card, animation and motion, carousel, themes and branding | [03-sign-display.md](03-sign-display.md) |
| 04 | Phone Control | Join flow, the signed pass, the store, protections, privacy and polling volume | [04-phone-control.md](04-phone-control.md) |
| 05 | Deployment and Operations | The deployment shapes (online host first, then the local and BrightSign fallbacks), kiosk start-up, settings, unattended running, testing and the pre-launch checklist | [05-deployment-and-operations.md](05-deployment-and-operations.md) |
| 06 | Coding Standards | Conventions for the code in this project | [06-coding-standards.md](06-coding-standards.md) |
| 07 | API Contracts | Request and response shapes, status codes and limits for the three routes | [07-api-contracts.md](07-api-contracts.md) |

### Supporting documents

| Kind | Name | Description | Link |
| --- | --- | --- | --- |
| Planning | 01 - Plan | The original goal, scope, open questions and next steps | [planning/01-plan.md](planning/01-plan.md) |
| Research | LibCal data source | What the LibCal list endpoint offers and how it behaves | [research/libcal-data-source.md](research/libcal-data-source.md) |
| Research | Display players and browser support | Which browsers and players can show the sign, with a compatibility table and sources | [research/display-players-and-browser-support.md](research/display-players-and-browser-support.md) |
| Research | Appspace and emergency alerts | How TMU Safe alerts reach screens through Appspace, which feeds exist and the options for this sign | [research/appspace-emergency-signage.md](research/appspace-emergency-signage.md) |
| Decision | Events source | Why the public JSON list endpoint was chosen | [decisions/2026-12-02-events-source.md](decisions/2026-12-02-events-source.md) |
| Decision | Phone control transport | Why HTTP polling replaced the WebSocket relay | [decisions/2026-12-02-phone-control-transport.md](decisions/2026-12-02-phone-control-transport.md) |
| Decision | Time source | Why the sign takes its time from an open time server | [decisions/2026-12-02-time-source.md](decisions/2026-12-02-time-source.md) |
| Decision | Touch and direct sign-up | Touch on the sign, the sign-up sheet, direct links to LibCal registration and what LibCal allows | [decisions/2026-12-04-touch-and-direct-sign-up.md](decisions/2026-12-04-touch-and-direct-sign-up.md) |
| Decision | Hosting (online preferred) | Why an online host is preferred, the local fallbacks and the questions still to answer | [decisions/2026-12-03-hosting.md](decisions/2026-12-03-hosting.md) |
| Audit | Accessibility, December 2, 2026 | Evaluation of the sign and phone page against WCAG 2.2 level AA | [audits/2026-12-02-accessibility.md](audits/2026-12-02-accessibility.md) |
| Audit | Code audit, December 3, 2026 | Review of the code for defects and risks | [audits/2026-12-03-code-audit.md](audits/2026-12-03-code-audit.md) |

## Where to start

- A Library manager: this document, then [03 - Sign Display](03-sign-display.md) and the privacy section of [04 - Phone Control](04-phone-control.md#privacy).
- A developer: [01 - System Architecture](01-system-architecture.md), then [07 - API Contracts](07-api-contracts.md) and [06 - Coding Standards](06-coding-standards.md).
- Whoever deploys it: [Hosting](decisions/2026-12-03-hosting.md), then [05 - Deployment and Operations](05-deployment-and-operations.md) and [Display players and browser support](research/display-players-and-browser-support.md).
