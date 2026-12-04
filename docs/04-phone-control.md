# 04 - Phone Control

A learner can browse the sign's events on their own phone and choose which one the big screen features. This document covers the join flow, what a phone can do, how the control route and its store work, the protections in place and their limits, privacy, the optional usage statistics and the volume of requests involved.

The code is in `src/app/join/Controller.tsx` (with its themed pieces in `src/app/join/parts.tsx`), `src/app/api/control/route.ts`, `src/lib/store.ts` and `src/lib/control.ts`. Exact request and response shapes are in [07 - API Contracts](07-api-contracts.md#apicontrol). The choice of plain HTTP polling over WebSockets is explained in [the transport decision record](decisions/2026-12-02-phone-control-transport.md).

**Status:** phone control has only run on a development machine with the in-memory store. The Redis path has not yet run against a real store. The preferred deployment is an online host, where phone control must use the Redis store, so that path is the critical untested item and must be tested on the first online deployment. See [Hosting](decisions/2026-12-03-hosting.md).

## The join flow

1. The learner scans the QR code in the sign's footer, which opens `/join` with the join code filled in. They can also type the address and enter the code by hand.
2. They press "Join". The phone page sends the code to the control route.
3. The route checks the code, the rate limit and the cap on connected phones, then returns a signed pass and a label such as "Guest 1A2B".
4. The phone page loads the list of events and shows it. Focus moves to a heading that says "You are connected", so a screen reader announces it.
5. The sign notices the phone at its next check, within `POLL_IDLE_SECONDS` (default 3), and its footer shows how many people are browsing.

The join code comes from `NEXT_PUBLIC_JOIN_CODE` (default `TMULIB`) and is not case sensitive. The form accepts at most six characters and enables "Join" from four, so the code should be four to six letters or digits. The application does not check the setting itself.

There is no account and no login here. Registering happens on LibCal, and only if the learner chooses to: LibCal's form asks for a name and a TMU email address, and needs no TMU login.

The phone must be able to reach the server that the sign uses. The footer QR code carries `PUBLIC_URL`, read on the server when the sign is requested (the older name, `NEXT_PUBLIC_PUBLIC_URL`, is still read if `PUBLIC_URL` is unset), or the address the sign was opened with if neither is set. If that address is a local one, such as `localhost`, no phone could open it, so the footer offers the Library's public events calendar instead of phone browsing. On the preferred online host this is a public HTTPS address, which phones reach over the internet from any network, on campus Wi-Fi or mobile data. The question of network reachability arises only if a local fallback is used: with the server on a device behind the display, phones can join only where the campus network lets them reach that device, and not on mobile data. That case has not been tested. See [05 - Deployment and Operations](05-deployment-and-operations.md#how-phones-reach-the-device).

## What a phone can do

| Action on the phone | Effect |
| --- | --- |
| Tap an event in the list | The sign features that event for everyone |
| Previous and Next | Step the featured event back or forward through the phone's list |
| All events, In person, Online | Filter the list on the sign and on every connected phone, and feature the first match |
| "Sign up" or "See details" | "Sign up" opens LibCal's registration for the featured event directly, in a new tab on the phone: the event page scrolled to its registration section, where "Begin Registration" is the first thing shown. "See details", for an event without registration, opens the event page |

The phone page lists up to 14 events that have not ended. An event in progress shows a "Happening now" badge in its list item and in the "On the screen now" panel, as on the sign. Its "On the screen now" panel mirrors what the sign is featuring, including changes made by other phones, and is announced politely to screen readers.

Control is shared. There is one sign and one picture: the most recent choice from any phone, or a tap on a touchscreen sign (`TOUCH=1`, see [03 - Sign Display](03-sign-display.md#touch)), wins, and a filter applies to everyone.

## Signing up from the phone

The learner signs up on their own phone, on LibCal, and nothing they type passes through this application. "Sign up" takes them straight to the registration section of the event's LibCal page (`#event-pre-registration`), one tap from the form, and the line beneath the button says that LibCal will ask for their name and TMU email.

A sign-up form inside the phone page was considered and is not possible today. LibCal does not allow its pages inside another site's page (`X-Frame-Options: deny`), and its documented API, which could register a learner from this application, needs OAuth client credentials that the project does not have. Replaying the private requests behind LibCal's own form was ruled out. If the Library issues credentials and a privacy review agrees, a server route could take the place of the link behind a setting; the link is built in one place for that reason. The findings and the decisions the Library needs to make are in [Touch on the sign and direct sign-up](decisions/2026-12-04-touch-and-direct-sign-up.md).

## The phone page in each theme

The phone page is drawn in the sign's theme (`THEME`, or `?theme=` while `THEME_PREVIEW=1`), as a phone-sized sibling of the sign: the same role tokens and fonts, at a phone's scale. The theme's radii and shadows are halved, so a rounded panel on the sign is a rounded card of the same proportions on a phone.

| Theme | On the phone |
| --- | --- |
| `tmu-libraries` | The lock-up over a black rule; "Workshops and events" in bold; "On the screen now" in a black frame with a TMU Blue left edge and a gold label; gold date blocks; hairlines between events; square corners |
| `dme-puncher` | Cream ground with the sky and lemon pools and faint rings; the DME Lab mark and name; pill-shaped filters; rounded white cards with soft blue-tinted shadows; a gold date block for the event on the screen and pale sky ones for the rest |
| `library` | The lock-up on a white band over the blue gradient and grain; "Workshops and" in a light italic over a bold "events"; thin white rules; white "Sign up" button; translucent date blocks with gold for the event on the screen |
| `acid-rave` | The lime ticker; the DME Lab mark and name; near-black ground with the violet, pink and cyan light standing still; the headline and the title in lime; events in tilted lime, pink, cyan and violet bands, the one on the screen ringed in lime |

The event on the screen is marked by colour and by an "On screen" tag, never by colour alone. Every text colour is checked for AA contrast, including the new pairs on the phone (the selected event over the background and its tag) and the sign-up sheet. The phone uses the still version of each ground. The library poster's pale highlights are left out there, because on a phone they would sit behind text. `acid-rave`'s animated background is not loaded on a phone: three large blurred layers moving all the time cost battery and smooth scrolling and add motion to a page people read. The ticker scrolls and the "Happening now" dot pings, and both stop with `MOTION=reduced` or `off` or the phone's own reduced-motion setting. That is all a phone can do. It cannot change event data, see other phones or reach anything beyond the public list.

## The control route

One route, `/api/control`, serves both sides.

| Request | Sent by | Purpose |
| --- | --- | --- |
| GET | The sign | Ask what the phones want shown |
| POST `join` | A phone | Join with the code and receive a signed pass |
| POST `poll` | A phone | Stay connected and learn what is on the sign |
| POST `set` | A phone | Set the filter and the featured event |
| POST `leave` | A phone | Leave at once when the page is closed |
| POST `touch` | The sign, only with `TOUCH=1` | A learner tapped a row on a touchscreen sign: feature that event, as a phone pick would. It needs the join code but no pass, and is refused when `TOUCH` is off |

Every answer that reports state carries the same fields: whether the sign is being driven, the filter, the featured event, the number of connected phones, the server's clock and the build identifier.

## The signed pass

Joining returns a pass that every later request must carry. It has three parts joined by full stops: a random identifier, the time of issue and a signature.

- The signature is an HMAC-SHA256 over the store key (which includes the join code), the identifier and the time of issue, shortened to 32 characters.
- The signing key is `CONTROL_SECRET` if set. Otherwise it is the store's token, which every instance of a deployment already shares. With neither, as in local development or on a single local server, it is a random key that lasts until the process stops. A restart then invalidates every pass, and phones join again.
- A pass is valid for 12 hours from issue. A pass that is malformed, signed with a different key or expired is refused with "Join again to continue."
- Changing the join code or the signing key invalidates every pass already issued.
- The phone page holds the pass in memory only. Reloading the page means joining again.
- Leaving removes the phone from the record but does not cancel the pass. The same pass can reconnect until it expires.

The pass stops phones being invented without joining. It does not identify a person.

## The store and its two modes

The route keeps no state in its own memory. It uses a small store, chosen when the server starts.

| Mode | When | Behaviour |
| --- | --- | --- |
| Redis | `KV_REST_API_URL` and `KV_REST_API_TOKEN` are set (or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) | Commands are sent to the store's REST interface as pipelines, each with a four-second time limit |
| In memory | No store settings, and not on a platform of short-lived instances. Or `CONTROL_STORE=memory` | State is held in the server process. Correct for local development and for one long-running server, such as a small PC or a Raspberry Pi behind the display |
| Missing | No store settings, on a platform the code recognizes as running short-lived instances (Vercel, Netlify or a host built on AWS Lambda). Or `CONTROL_STORE=redis` with no store settings | Every request is refused. The route answers 503 with "The screen did not answer. Try again in a moment.", and the sign's footer quietly offers the events calendar in place of phone browsing |

The third mode is deliberate. On such platforms instances do not share memory, so an in-memory store there would make phones appear and disappear at random. The code cannot recognize every such host. Where the application runs as more than one instance on a host it does not recognize, set `CONTROL_STORE=redis` so that a missing store is reported.

The store is chosen by how the application runs, not by who hosts it. On the preferred online host, if it runs the application as short-lived functions as Vercel does, the functions do not share memory and the Redis store is required. That path has never run against a real store and is the critical untested item. On a single long-running server, such as a Node.js host with one instance or a local fallback device, the in-memory store is the right choice, not a stopgap, and no Redis account is needed.

The store holds two kinds of data:

- **One record per sign**, keyed by the join code: the filter, the featured event, the time of the last change and one entry per connected phone holding its last-seen time.
- **Rate-limit counters**, one per caller tag and time window.

## Presence and idle rules

| Rule | Value | Where set |
| --- | --- | --- |
| A phone checks in | Every 1.5 seconds, while its page is visible | Fixed in code |
| A phone counts as connected | If it checked in within the last 12 seconds | Fixed in code |
| The sign is "driven" | While the last change was made within `IDLE_SECONDS` and either at least one phone is connected or that change was a tap on the sign | Default 30, range 5 to 600 |
| The sign checks for phones | Every second while one is connected, otherwise every `POLL_IDLE_SECONDS` | Default 3, range 1 to 60 |

In practice:

- When the phones go quiet for `IDLE_SECONDS`, or the last one leaves, the route reports "not driven". The sign shows all events and resumes its carousel.
- A phone whose page is hidden, for example when the learner switches to LibCal to sign up, stops checking in and is dropped after 12 seconds. When the page is visible again it checks in at once and is counted again.
- A phone page that is closed sends a `leave` message as it goes. If that message is lost, the 12-second rule removes it.
- After four failed checks in a row, the phone page returns to the join form with "Join again to keep browsing." and a "Rejoin" button.
- If the sign's own requests to the control route fail twice in a row, its footer shows the events calendar QR code in place of phone browsing, and switches back by itself once the route answers. See [03 - Sign Display](03-sign-display.md#the-footer).
- When the control route cannot reach its store, a phone shows "The screen did not answer. Try again in a moment."
- Expect up to about a second between a tap and the sign changing.

## Protections

The join code is printed on a public sign, so it is a doorway and not a lock. The protections limit misuse.

| Protection | Detail |
| --- | --- |
| Signed pass | `poll`, `set` and `leave` require a valid pass |
| Join rate limit | 20 joins a minute from one address |
| Change rate limit | 40 changes every ten seconds from one address |
| Cap on phones | 60 connected at once. A further join, or a dropped phone trying to return, is told "The screen is busy. Try again in a moment." |
| Input checks | Only the three known filters are accepted. An event must be listed and not yet ended; an event in progress is accepted |
| Request checks | POST bodies must be JSON objects of at most 600 characters, declared as `application/json` |
| Same-site check | A POST whose `Origin` header names another site is refused |
| Security headers | A content security policy and related headers on every response. See [05 - Deployment and Operations](05-deployment-and-operations.md#security-headers) |

### What these do not stop

- **Shared addresses.** Rate limits are counted per network address. Many people on campus Wi-Fi may share one address, so one heavy user could use up the allowance for others, and a determined person could join repeatedly until the cap of 60 is reached and keep others out for a time.
- **Holding the sign.** Anyone with the code can keep one event on the sign by continuing to pick it.
- **Requests not sent by a browser.** The same-site check relies on the `Origin` header, which a script can omit. Such a script still needs the code and a pass.
- **Reading the state.** The GET request needs no code or pass. It reveals only the filter, the featured event's id and the number of connected phones.
- **Address honesty.** The limits rely on the caller's address being reported truthfully, and which header carries it depends on what sits in front of the application. On Vercel the code reads the headers Vercel sets itself. Behind a proxy, the proxy must overwrite a header with the caller's address and `CLIENT_ADDRESS_HEADER` must name it. With no proxy, as on a local server that phones reach directly, the framework fills in `x-forwarded-for` from the connection only when the caller sent none, so a caller who sets that header can dodge the per-address limits. The signed pass and the cap on phones still apply. None of this has been verified on a deployment.

None of these exposes personal data or changes any event. If misuse occurs, change `NEXT_PUBLIC_JOIN_CODE` and build again, or restrict access with the firewall rules of the host or the device.

## Privacy

The phone page states: "No account is needed here, and this page keeps no record of who you are." When the optional usage statistics are on (see below), it says instead: "No account is needed here. This page collects anonymous usage statistics to help improve the service." What the application keeps:

| Data | Kept where | For how long |
| --- | --- | --- |
| A random identifier and last-seen time for each connected phone | The store record | Ignored after 12 seconds of silence and deleted at the sign's next check or the next join |
| The filter, the featured event and the time of the last change | The store record | In Redis, the record expires 24 hours after its last write |
| A count of recent joins and changes, filed under a 16-character tag derived from the caller's address and the signing key by a one-way hash | The store | In Redis, 120 seconds for joins and 20 seconds for changes. In memory, cleared within about a minute after that |
| The signed pass | The phone page's memory | Until the page is closed or reloaded |

Notes:

- The caller's address itself is never stored by the application, only the derived tag.
- No cookies are set. The phone page writes nothing to browser storage. The one exception is Google Analytics with `GA_STORE_COOKIES` on, described under "Usage statistics".
- No names, emails, student numbers or device details are requested or stored. The "Guest" label is taken from the random identifier. "Sign up" sends the learner to LibCal, where any details are entered, and on a touchscreen sign the sign-up sheet hands off to the learner's phone, so nothing personal is typed on the shared screen.
- In memory mode the record lasts until the process stops, and it holds nothing beyond what the table lists. Entries for phones that have gone are deleted at the sign's next check, and expired counters are cleared once a minute.
- The hosting platform and the store provider may keep their own request logs, which can include network addresses. With online hosting preferred, this applies to the planned deployment. Their retention terms are outside this code and must be checked before launch.
- Signing up takes place on LibCal under its own privacy terms.
- With usage statistics off, which is the default, nothing is sent to any analytics service.

## Usage statistics

The phone page can report how phone control is used to Google Analytics 4. It is off unless `GA_MEASUREMENT_ID` is set, and it never runs on the sign or on its error screens, where a display left running would swamp the figures. The reasons and the alternatives considered are in [the usage statistics decision](decisions/2026-12-03-usage-statistics.md). Settings are in [05 - Deployment and Operations](05-deployment-and-operations.md#settings).

**Before it is switched on,** the use of Google Analytics, and of its cookies in particular, needs a privacy review under TMU's policies. The review may conclude that a privacy notice or a consent step is needed on the phone page. This application does not provide a consent banner.

### Events

Event names and parameters follow GA4's lower snake case. The code is in `src/lib/analytics.ts` and `src/app/join/Controller.tsx`.

| Event | Sent when | Parameters |
| --- | --- | --- |
| `phone_join` | A join succeeds | None |
| `phone_join_failed` | A join is refused or not answered | `reason`: `wrong_code` (403), `busy` (the cap on phones is reached), `rate_limited` (too many joins from one address) or `unreachable` (no answer, or any other failure) |
| `phone_rejoin` | A join succeeds after the page gave up on a dropped connection and offered Rejoin. Sent in place of `phone_join` | None |
| `phone_pick_event` | The sign accepts an event picked on the phone | `libcal_event_id`: the LibCal event id. `method`: `list`, `previous` or `next` |
| `phone_filter` | The sign accepts a filter | `filter`: `all`, `in_person` or `online` |
| `phone_signup_click` | The LibCal link for the event on the screen is tapped | `libcal_event_id` |
| `phone_session_end` | The page is closed or left, or the connection drops. Sent once a session, with the transport GA4 provides for pages that are closing (`transport_type: beacon`) | `session_seconds`: seconds from the join. `pick_count`: events picked in the session (filters not counted) |
| `phone_connection_lost` | The page stops trying after four missed requests in a row and shows Rejoin | None |

Google Analytics also records its own page view of `/join`. A session whose page is left open in the background is not reported as ended until the page is closed, and a phone that goes to sleep may never report it.

### What is and is not sent

- Only the fixed codes, counts and LibCal event ids above. Never the signed pass, the random identifier inside it, the guest label, the join code or anything typed.
- The address reported to Google is the phone page without its query (`/join`), so the join code in the QR code's address is not sent.
- Consent Mode: advertising storage, ad user data and ad personalization are always denied. Analytics storage is denied as well unless `GA_STORE_COOKIES` is on, so by default Google Analytics sets no cookie and sends cookieless measurements.
- Google signals and ad personalization are switched off, ad click identifiers are redacted and `anonymize_ip` is set. GA4 does not log or store full network addresses in any case. Google still receives each request, with the phone's network address and browser details, as any website does.
- The security policy allows Google's analytics hosts on the phone page only, and only while analytics is on. See [05 - Deployment and Operations](05-deployment-and-operations.md#security-headers).

## Polling cadence and volume

Phone control works by polling, so requests continue for as long as a sign is on. The figures below are worked out from the intervals in the code. They are not measurements.

| Source | Interval | Requests in 24 hours | Store commands per request |
| --- | --- | --- | --- |
| One sign, no phone connected | `POLL_IDLE_SECONDS`, default 3 s | 28,800 | 1, plus 2 more when it tidies away a dropped phone |
| One sign, while any phone is connected | 1 s | At a rate of 86,400 | 1 |
| One phone, while connected and visible | 1.5 s | At a rate of 57,600 | 3 |
| Each join | Once | Not applicable | 6 or 7 |
| Each change | Once | Not applicable | 5 |

Over a 30-day month, one idle sign makes about 860,000 requests (28,800 a day). Each connected phone sends 57,600 requests a day at three store commands each, about 170,000 store commands a day for as long as it stays connected, on top of the sign's own checks every second while any phone is connected.

Raising `POLL_IDLE_SECONDS` to 10 lowers the idle figure to 8,640 requests a day, at the cost of a longer wait before the sign notices the first phone. A sign also asks for events every `EVENTS_REFRESH_SECONDS` (five minutes by default) and for the time every ten minutes, which is small by comparison.

On the preferred online host the figures matter: requests are metered by the host and store commands by the store. Only on a local fallback server with the in-memory store is none of this metered, since the requests stay on the campus network and there are no store commands. The request allowance of the hosting plan and the command allowance of the store plan have not been checked against these figures. No plan limits or prices are stated here: they must be confirmed with the providers' current terms before a sign is left running. See [05 - Deployment and Operations](05-deployment-and-operations.md#pre-launch-checklist).
