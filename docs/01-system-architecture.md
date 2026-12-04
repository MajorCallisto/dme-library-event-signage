# 01 - System Architecture

Library Events Signage is one Next.js 15 application using the App Router, React 19, TypeScript and Tailwind CSS 4. It has two pages and three API routes, no custom server and no database of its own. It does not depend on a particular host, and the preferred deployment is an online host: see [Deployment shapes](#deployment-shapes). This document describes the parts, how data moves between them and where state is held.

For the purpose and status of the project, see [00 - Executive Summary](00-executive-summary.md). For exact request and response shapes, see [07 - API Contracts](07-api-contracts.md).

## Components

```mermaid
flowchart LR
  subgraph Browsers
    Sign["Sign display<br/>page / (Screen.tsx)"]
    Phone["Learner's phone<br/>page /join (Controller.tsx)"]
  end

  subgraph App["Next.js application (server side)"]
    Events["/api/events"]
    Time["/api/time"]
    Control["/api/control"]
    Lib["Events module<br/>src/lib/events.ts"]
    Store["Store module<br/>src/lib/store.ts"]
  end

  subgraph External["External services"]
    LibCal["LibCal<br/>public JSON list endpoint"]
    TimeServer["Open time server"]
    Redis["Redis store over REST<br/>(in memory on a single server)"]
    EventPage["LibCal event pages"]
  end

  Sign -->|"every 5 minutes by default"| Events
  Sign -->|"every 10 minutes"| Time
  Sign -->|"GET, every 1 to 3 seconds"| Control
  Phone -->|"on join, then every 5 minutes by default"| Events
  Phone -->|"POST join, poll, set, leave"| Control
  Phone -.->|"sign-up link opens"| EventPage
  Events --> Lib
  Control --> Lib
  Control --> Store
  Lib --> LibCal
  Time --> TimeServer
  Store --> Redis
```

| Component | Source | Role |
| --- | --- | --- |
| Sign page | `src/app/page.tsx`, `src/components/Screen.tsx` | Renders the sign. The page fetches the first set of events on the server, then the browser keeps itself current |
| Phone page | `src/app/join/page.tsx`, `src/app/join/Controller.tsx`, `src/app/join/parts.tsx` | The join form and the event browser a learner uses on their phone, drawn in the sign's theme |
| Touch on the sign | `src/components/touch.tsx` | Only with `TOUCH=1`: tap targets over the rows and the "Sign up" tile, and the sign-up sheet. See [03 - Sign Display](03-sign-display.md#touch) |
| Events module | `src/lib/events.ts` | Fetches LibCal, maps and filters events, falls back to the bundled sample |
| Events route | `src/app/api/events/route.ts` | Serves the events module's result as JSON |
| Time route | `src/app/api/time/route.ts` | Answers with the current time, corrected against an open time server |
| Control route | `src/app/api/control/route.ts` | Holds what the phones, or taps on a touchscreen sign (`TOUCH=1`), have asked the sign to show |
| Store module | `src/lib/store.ts` | One small shared record plus rate-limit counters, in Redis or in memory |
| Shared shapes and helpers | `src/lib/types.ts`, `src/lib/control.ts`, `src/lib/format.ts` | TypeScript types, the join code, date and text formatting |
| QR code component | `src/components/Qr.tsx` | Draws QR codes in the browser as inline SVG, using the `qrcode` package. No outside service is called |
| Error pages | `src/app/error.tsx`, `src/app/global-error.tsx`, `src/components/CalendarScreen.tsx` | Shown if a page, or the layout itself, fails while drawing. The sign becomes a poster with a QR code for the Library's events calendar, the phone page a link to it. Neither mentions the failure, and both reload once the server answers |

## Routes

| Route | Kind | Rendering | Purpose |
| --- | --- | --- | --- |
| `/` | Page | Rendered on every request | The sign |
| `/join` | Page | Rendered on request, reads `?code=` | The phone page |
| `/api/events` | GET | On every request, never cached. The server keeps the LibCal list for `EVENTS_REFRESH_SECONDS` (default 300) | Events as JSON |
| `/api/time` | GET | On every request, never cached | Current time |
| `/api/control` | GET and POST | On every request, never cached | Phone control state |

## What runs where

| On the server | In the browser |
| --- | --- |
| The LibCal request, mapping, filtering and the sample fallback | The "not ended yet" rule and the "Happening now" badge, the list of four rows and the carousel |
| The request to the time server and the clock correction | The clock display, which ticks every ten seconds |
| Join code check, pass signing and checking, rate limits and the cap on phones | Polling the control route and the events route |
| All reads and writes to the store | QR code drawing and measuring where the connector line runs |
| Reading every environment variable. `NEXT_PUBLIC_JOIN_CODE` is fixed into the browser code at build time, and `FRAME_ANCESTORS` into the security headers. The public address (`PUBLIC_URL`), the calendar address (`CALENDAR_URL`) and the refresh interval are read when a page is requested and passed to the browser | Reloading after an error or a new build |

The events module and the store module import `server-only`, so they cannot be bundled into browser code.

## Data flow

1. **Events.** The sign page calls the events module on the server and passes the result to the browser as its starting data. After that the browser asks `/api/events` every `EVENTS_REFRESH_SECONDS` (five minutes by default). The phone page asks the same route when it joins and at the same interval while joined. The server keeps the list from LibCal for the same interval. See [02 - Events Data](02-events-data.md).
2. **Time.** The sign asks `/api/time` at start and every ten minutes, and keeps the difference between that answer and its own clock. See [02 - Events Data](02-events-data.md#the-time-route).
3. **Control.** The sign sends a GET to `/api/control` every second while a phone is connected and every `POLL_IDLE_SECONDS` (default 3) otherwise. A phone sends a POST to join, one every 1.5 seconds to stay connected and one for each change. See [04 - Phone Control](04-phone-control.md).
4. **Sign-up.** The sign shows a QR code and address for the featured event. The phone page shows a link straight to the event's registration section on LibCal, and on a touchscreen sign the "Sign up" tile opens a sheet with a QR code to the same place. Registration never passes through this application.
5. **Touch.** On a touchscreen sign (`TOUCH=1`), a tap on a row features the event at once and sends a POST `touch` to `/api/control`, which stores it as a pick, so phones show it and the sign takes over again after `IDLE_SECONDS`.

### A phone joins and picks an event

```mermaid
sequenceDiagram
  participant P as Phone (/join)
  participant C as /api/control
  participant S as Store
  participant E as /api/events and events module
  participant D as Sign display (/)

  loop Every POLL_IDLE_SECONDS while no phone is connected
    D->>C: GET
    C->>S: read record
    C-->>D: driven false, guests 0
  end

  P->>C: POST action join, code
  C->>S: count this address (rate limit)
  C->>S: read record, check the cap
  C->>S: write guest entry with last-seen time
  C-->>P: signed pass, label, current state
  P->>E: GET /api/events
  E-->>P: list of events

  loop Every 1.5 seconds while the page is visible
    P->>C: POST action poll, pass
    C->>S: refresh last-seen time
    C-->>P: current state
  end

  D->>C: GET
  C-->>D: guests 1 (sign now checks every second)

  P->>C: POST action set, pass, filter, focusId
  C->>S: count this address (rate limit)
  C->>E: is the event listed and not ended?
  C->>S: write filter, focusId, touched
  C-->>P: driven true, focusId
  D->>C: GET
  C-->>D: driven true, filter, focusId
  Note over D: The sign features the chosen event and pauses its carousel
```

## Where state lives

| State | Where | Lifetime |
| --- | --- | --- |
| Events | Fetched from LibCal on demand and kept in the memory of each server instance. A copy is held in the browser of each sign and phone | Replaced at each refresh, every `EVENTS_REFRESH_SECONDS`. Nothing is written to disk or to the store |
| Sample events | `src/data/sample-events.json`, bundled with the build | Fixed until the file is replaced |
| Control record: filter, featured event, time of the last change, one entry per connected phone | The store, under one key named after the join code | In Redis, cleared a day after the last write. In memory, until the process stops |
| Rate-limit counters | The store, one counter per caller tag and time window | In Redis, twice the window: 120 seconds for joins and 20 seconds for changes. In memory, cleared within about a minute of expiring |
| The signed pass | In the memory of the phone page only. It is not written to a cookie or to browser storage | Lost when the page is closed or reloaded. Valid for 12 hours at most |
| Clock correction | In memory on the server (time server difference) and in the sign's browser (server difference) | Re-measured at most once a minute on the server and every ten minutes by the sign |
| Time of the last automatic reload | `sessionStorage` in the sign's browser | The browser session |

The control route keeps no state of its own. Every request reads or writes the store. That is what allows the same code to run on a platform where instances do not share memory, with the Redis store, and on one long-running server, with the in-memory store.

## External services

| Service | Used for | Called from | If it fails |
| --- | --- | --- | --- |
| LibCal JSON list endpoint (`LIBCAL_BASE`) | The list of events | The server | The bundled sample is shown, without comment, and LibCal is asked again after 30 seconds |
| LibCal event pages and event images | Sign-up, and the optional image on the featured card | The learner's phone and the sign's browser | The link or image does not load. The sign is otherwise unaffected |
| Open time server (`TIME_API_URL`, default timeapi.io) | The current time | The server | The server's own clock is used |
| Google Analytics 4, optional and off by default (`GA_MEASUREMENT_ID`) | Anonymous usage statistics from the phone page only. See [04 - Phone Control](04-phone-control.md#usage-statistics) | The learner's phone | Nothing is reported. The phone page is otherwise unaffected |
| LibCal public calendar page (`CALENDAR_URL`) | The QR code and address the footer and the error pages offer when phone browsing is not available | The learner's phone | The link does not load. The sign is otherwise unaffected |
| Redis store over REST (Upstash), where one is needed | The control record and rate-limit counters | The server | The control route answers 503. After two missed requests in a row the sign's footer quietly offers the events calendar in place of phone browsing. The rest of the sign works |
| The host: preferably an online host (Vercel or any Node.js host), with a device behind the display as a fallback. Provider not yet chosen | Running the application | Not applicable | Not applicable |

The Redis path has not yet run against a real store, and nothing has been deployed. See [05 - Deployment and Operations](05-deployment-and-operations.md).

## Deployment shapes

The preferred shape is an online host at a public HTTPS address. The local server is a documented fallback. The architecture above is the same in every case. What changes is where the server half runs and how the two kinds of browser reach it.

| Shape | Server | Sign | Phones reach the server | Store |
| --- | --- | --- | --- | --- |
| Online host (preferred) | Vercel, or any Node.js host reachable from the internet | Any recent browser or player pointed at the public address, including a BrightSign player on BrightSignOS 9.1 or later. The display needs outbound internet access | At the public address, over the internet from any network | Redis on a platform of short-lived functions such as Vercel, where instances do not share memory. In memory only on one long-running server |
| Local server (fallback) | A small PC or a Raspberry Pi behind the display | Chromium in kiosk mode on the same device | At the device's address, only if the campus network lets phones reach it. Never on mobile data | In memory |

The browser on the display must be Chrome or Chromium 111 or later. None of these shapes has been tested, and nothing has been deployed online. The decision and the questions still open are in [Hosting](decisions/2026-12-03-hosting.md), the steps are in [05 - Deployment and Operations](05-deployment-and-operations.md) and the browser findings are in [Display players and browser support](research/display-players-and-browser-support.md).

## Archived code

An earlier version of phone control used a WebSocket relay and a custom server. It is kept in `archive/thirdwave/` for reference. It is excluded from TypeScript and lint checks and is not built. The reasons for the change are in [the transport decision record](decisions/2026-12-02-phone-control-transport.md).

## Related documents

- [03 - Sign Display](03-sign-display.md) for the layout and behaviour of the sign.
- [Hosting](decisions/2026-12-03-hosting.md) for the preferred online host, the fallbacks and what is still open.
- [Display players and browser support](research/display-players-and-browser-support.md) for which players can show the sign.
- [06 - Coding Standards](06-coding-standards.md) for conventions used in the code.
- [Code audit, December 3, 2026](audits/2026-12-03-code-audit.md) for known defects and risks.
