# Touch on the sign and direct sign-up

| | |
| --- | --- |
| **Status** | Accepted for the prototype. Touch is off by default (`TOUCH`). Registration from inside this application waits on LibCal API credentials and a decision by the Library |
| **Authors** | DME Lab, TMU Libraries |
| **Supersedes** | None. Extends [Themes](2026-12-03-themes.md) (the phone page) and the sign-up path in [00 - Executive Summary](../00-executive-summary.md#key-decisions) |
| **Implemented in** | `src/components/touch.tsx`, `src/components/Screen.tsx`, `src/components/acid/AcidSign.tsx`, `src/app/api/control/route.ts`, `src/lib/control.ts`, `src/lib/settings.ts`, `src/lib/format.ts` (`signUpUrl`), `src/app/page.tsx`, `src/app/join/Controller.tsx`, `src/app/join/parts.tsx`, `packages/prototype-theme/theme.css`, `packages/prototype-theme/contrast-pairs.json`, `scripts/smoke.mjs`, `.env.example` |

## Context

Four requests arrived together:

1. The sign may be shown on a touchscreen, so a learner should be able to tap an event in the "Coming up" list to feature it.
2. The phone page should carry the sign's theme.
3. A learner should be able to sign up on their phone directly, without clicking through the Library's event page.
4. On a touchscreen, the featured event's "Sign up" should open a direct sign-up as well.

Requests 3 and 4 depend on what LibCal allows. That was investigated first, on December 4, 2026, with public `GET` requests only. No registration was submitted.

## What LibCal allows

### The public event page

Fetched: `https://calendar.library.torontomu.ca/event/4085774` (a workshop with registration on).

| Finding | Evidence |
| --- | --- |
| The page cannot be shown inside another site's page | Response header `X-Frame-Options: deny`. The only content security policy is `upgrade-insecure-requests`, with no `frame-ancestors` that would allow framing. Browsers refuse to draw a page with `deny` in a frame on any site ([MDN: X-Frame-Options](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Frame-Options)) |
| Registration needs no TMU login | The form is part of the public page. It asks for a first and last name and a "TMU Email" (with the note "non @torontomu.ca email addresses may be blocked"). This event's form also asks for program of study and year of study or role (both required) and three optional questions. The only login link on the page is "Login to LibApps", for staff |
| The form is behind a button | The page shows "Registration is required. There are 45 seats available." and a "Begin Registration" button inside an element with the id `event-pre-registration`. The form itself (`lc-s-event-register`) is hidden until the button is pressed |
| The form posts to private endpoints | "Begin Registration" posts to `/ajax/event/begin/{id}` (it appears to hold a seat in a queue) and "Register" posts to `/ajax/event/submit/{id}`. These are LibCal's own page scripts, not a documented interface. They were not called |
| A direct link to the registration section works | `https://calendar.library.torontomu.ca/event/4085774#event-pre-registration` opens the page scrolled to "Begin Registration", checked in Chrome at phone size |

### The LibCal API

LibCal has a documented API, version 1.1, for which each LibCal site issues OAuth client credentials (a client id and secret) from its administration pages. On the TMU site:

| Request | Answer |
| --- | --- |
| `GET /1.1/events?cal_id=8236` | 403, "You do not have permission to perform this operation." (no token) |
| `GET /1.1/oauth/token` | 405, "The request method must be POST when requesting an access token" |
| `GET /admin/api` | Redirect to the LibApps login. The API documentation is behind a staff login |

So the API is present and protected, and its documentation and credentials are available only to LibCal administrators. A public project that uses the same API ([UCLA Library's libcal-proxy](https://github.com/UCLALibrary/libcal-proxy)) confirms the shape: a token from `/1.1/oauth/token` with credentials created under the site's API administration page, used for later requests.

What the API would allow, to be confirmed against the TMU site's own API documentation once a Library administrator can open it: reading events with their registration forms and seat counts, and registering a person for an event from a server that holds the credentials, so that a form drawn by this application could send a learner's details to LibCal without the learner leaving the page. It would not remove the privacy questions below; it would move the form into this application, which would then handle names and email addresses for the first time.

The credentials question is already open in [the LibCal data source research](../research/libcal-data-source.md#open-questions-for-library-systems).

## Options

### Sign-up on the phone

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| Embed the LibCal page in the phone page | An in-page sheet with LibCal's event page in an iframe | The learner never leaves the page | Impossible: LibCal sends `X-Frame-Options: deny` |
| Replay LibCal's form endpoints | This application draws the form and posts to `/ajax/event/begin` and `/ajax/event/submit` | Feels native | Uses private endpoints that can change without notice, bypasses LibCal's own checks and puts personal data through this application with no agreement. Ruled out |
| Credentialed API route | A server route (`/api/register`) holds the client id and secret, draws LibCal's form questions and registers through the API | Native and supported | Needs credentials the project does not have, a privacy review and a decision to hold personal data in transit. Not built |
| Direct link to the registration section (chosen) | "Sign up" opens `{event url}#event-pre-registration` in the phone's browser | Works today with no credentials; one tap lands on "Begin Registration"; nothing personal passes through this application | The learner is on LibCal's page, not this one; if LibCal renames the section, the link still opens the event page, at the top |

### Sign-up from the sign on a touchscreen

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| Open LibCal on the sign | The kiosk browser navigates to the event page | Quick to build | A learner's name, TMU email, program and year typed on a shared public screen, readable by passers-by, possibly left on screen or remembered by the browser for the next person; the kiosk leaves the sign |
| Embedded form in a modal that clears itself | An iframe sheet that reloads after an idle time and on completion, with autofill off | Keeps the kiosk on the sign | Impossible today (`X-Frame-Options: deny`); even with framing allowed, browser autofill and timing make "cleared" hard to guarantee on a public device |
| A form through the API on the sign | The credentialed route above, drawn on the kiosk | Native | The same exposure of personal data on a shared screen; needs credentials |
| A sheet that hands off to the learner's phone (chosen) | A tap on the "Sign up" tile opens a large sheet with the event's title, a QR code for its registration section, the short address and "Done". It closes on "Done", a tap outside or Escape, or by itself after a minute with no touch | Nothing personal is ever typed on the sign; the learner finishes on their own phone, under their own browser's privacy; works today | One more step than typing on the kiosk; needs a phone with a camera (the printed address is the fallback) |

### Touch on the sign

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| Local state only | A tap changes the featured event in the sign's browser | Simplest | Phones would not see it, and the next control answer would undo it |
| Local state plus a report | The sign changes, then tells the server separately | Fast | Two paths to keep in step with the phones' |
| Through the control route (chosen) | A tap features the event at once and posts `touch` to `/api/control`, which stores it as a pick | The same path as a phone pick: phones see it, the carousel pauses and resumes after `IDLE_SECONDS` | Needs the route to accept a request from the sign, which never joins; kept behind `TOUCH` |

## Decision

- **`TOUCH` setting, off by default.** `TOUCH=1` is set where the display is a touchscreen. It is off by default because the displays planned so far take no input. With it off, the sign draws nothing tappable, so a non-touch display is exactly as before (screenshots before and after, in portrait at 1080 x 1920 and landscape at 1920 x 1080, are identical pixel for pixel), and the control route refuses the sign's `touch` request, so no new way to change the sign is open on a public address. It is read when a page is requested, like `THEME`, and reported in the control state so a running sign follows a restart.
- **Rows.** With `TOUCH=1` each row carries a clear button over its whole area, labelled for screen readers ("Show ... on the screen"), with a focus ring for keyboard focus only. Rows are at least 96 design pixels high (96 CSS pixels on a 1080 x 1920 display), well over the 44 a finger needs. Text selection, the long-press menu and double-tap zoom are switched off on the sign. There is no hover effect and no other visible cue: the band and connector moving to the tapped row are the response. A tap features the event at once, pauses the carousel and posts `touch`; the route checks the code, the same-site rule, the size limit, the change rate limit and that the event is listed, then stores it as a pick. The sign is driven while the last change is recent and either a phone is connected or that change was a tap on the sign.
- **The sign-up sheet** described above, in every theme and aspect band.
- **The phone page** links "Sign up" straight to the registration section, says that LibCal will ask for a name and TMU email, and is drawn in the active theme (see [04 - Phone Control](../04-phone-control.md#the-phone-page-in-each-theme)).
- **No registration inside this application.** The code is arranged so that a credentialed route can replace the link later: the link is built in one place (`signUpUrl` in `src/lib/format.ts`) and drawn in one component (`OnScreen` in `src/app/join/parts.tsx`), whose comment marks where an in-page form would go. No such route or form exists, and nothing asks for personal data.

## Consequences

- Learners still register on LibCal, under LibCal's privacy terms, now with one tap fewer.
- On a touchscreen sign, anyone at the screen can change the featured event, as anyone with a phone could already. The rate limit and event check apply.
- If LibCal changes its page and drops the `event-pre-registration` id, links still open the event page. The smoke test checks the link this application builds, not LibCal's page.

## What the Library needs to decide

1. **Is any display a touchscreen?** If so, set `TOUCH=1` there only, and test it on the real hardware and browser.
2. **API credentials.** Whether to issue LibCal API client credentials to this project, with what scope, and who holds the secret.
3. **Registration inside the application.** If credentials are issued, whether a form on the phone page may collect a learner's name and email and pass them to LibCal. That needs a privacy review under TMU's policies before it is built.
4. **Never on the shared screen.** Whether to confirm, as recommended, that personal details are never typed on the public sign, even with the API.
5. **The featured QR code.** The QR code on the featured card still leads to the event page, so the default sign stays unchanged. Pointing it at the registration section too is a one-line change, if the Library wants it.
6. **Non-TMU email addresses.** LibCal warns that they may be blocked, which matters for guests and alumni.

## Sources

- TMU Libraries LibCal event page, fetched December 4, 2026: [calendar.library.torontomu.ca/event/4085774](https://calendar.library.torontomu.ca/event/4085774)
- TMU LibCal API endpoints, requested without credentials on December 4, 2026: `https://calendar.library.torontomu.ca/1.1/events`, `https://calendar.library.torontomu.ca/1.1/oauth/token` and `https://calendar.library.torontomu.ca/admin/api` (LibApps login)
- UCLA Library, [libcal-proxy](https://github.com/UCLALibrary/libcal-proxy): an open project using the LibCal 1.1 API's OAuth token endpoint and administrator-issued client credentials
- MDN Web Docs, [X-Frame-Options](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Frame-Options)
