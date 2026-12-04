# Code Audit, December 3, 2026

An adversarial code review of the Library Events Signage prototype was run on December 2, 2026, after phone control moved from a WebSocket relay to plain HTTP requests (see [Phone control transport](../decisions/2026-12-02-phone-control-transport.md)). The review assumed the code was broken until shown otherwise and covered the sign (`/`), the phone page (`/join`), the three routes under `/api` and the deployment notes.

Every finding was addressed on December 3, 2026. This record lists each finding, where it was and how it was resolved, followed by the quality gate results and what remains open.

**Note added December 3, 2026.** The README was later shortened to a front page. The README content described in findings M3, M6, L5 and L7 now lives in the numbered documents: the protections, what they do not stop, privacy and the request volumes in [04 - Phone control](../04-phone-control.md), and the caller address header and the Vercel deployment steps in [05 - Deployment and operations](../05-deployment-and-operations.md). The findings below are kept as written.

## Summary

| Severity | Findings | Resolved |
| --- | --- | --- |
| High | 3 | 3 |
| Medium | 6 | 6 |
| Low | 10 | 10 |

Each resolution below was confirmed by reading the current code before it was recorded as done. Where a resolution has a limit worth knowing, the limit is stated with it.

## High

| Finding | Where | Resolution |
| --- | --- | --- |
| **H1.** The poll action accepted made-up phone ids with no cap. A caller could invent phones without joining, and 150 invented phones blocked real learners from joining | `src/app/api/control/route.ts` | Joining now issues a signed pass, and every later request (poll, set, leave) must carry it. A pass that was not issued by the route, or is more than 12 hours old, is refused. The cap of 60 connected phones now also applies to a phone that returns after being dropped. The smoke test sends 40 made-up ids and confirms none is counted |
| **H2.** Event end times were parsed in the server's time zone. A host running on UTC would drop events hours early | `src/lib/events.ts`, `src/lib/format.ts` | LibCal's times are no longer converted to a moment in time. The current time is formatted as Toronto local time in the same form and the two are compared as text. The control route, the sign and the phone page use the same comparison |
| **H3.** With no store configured on Vercel, the code silently used per-function memory, so phone control would appear and disappear at random | `src/lib/store.ts`, `src/app/api/control/route.ts`, `src/components/Screen.tsx` | On Vercel with no store configured, the store refuses to run. The control route answers that phone control is unavailable, and the sign's footer says "Phone control is offline". The rest of the sign works. In-memory state remains for local development and a single server |

## Medium

| Finding | Where | Resolution |
| --- | --- | --- |
| **M1.** Requests had no time limits. One stalled request could stop the sign's polling for good | `src/components/Screen.tsx`, `src/app/join/Controller.tsx`, `src/lib/events.ts`, `src/lib/store.ts`, `src/app/api/time/route.ts` | Every request made by the sign and the phone page, and the server's request to LibCal, now has an eight-second limit. The server's requests to the store and to the time server have a four-second limit. After a failed request the sign schedules its next check as usual |
| **M2.** An unattended display had no error page and no way to pick up a new version | `src/app/error.tsx`, `src/components/Screen.tsx`, `next.config.ts` | A page that fails shows a holding message and reloads itself after 30 seconds. The control route reports which build answered, and a sign running an older build reloads itself, at most once every five minutes |
| **M3.** Off Vercel, the rate limit trusted a header that a caller can forge | `src/app/api/control/route.ts` | The caller's address is now taken first from the headers the host sets itself (`x-vercel-forwarded-for`, then `x-real-ip`). `x-forwarded-for` is used only when neither is present, so a host other than Vercel needs a proxy in front that sets `x-real-ip`. The README says so |
| **M4.** Keyboard and screen reader focus was lost after Join, when the form was replaced by the list | `src/app/join/Controller.tsx` | After joining, focus moves to a heading that says "You are connected. Browse workshops and events", so a screen reader announces it and Tab continues from the filters |
| **M5.** The time route called the time server on every request | `src/app/api/time/route.ts` | The time server is asked at most once a minute, and not again for 15 seconds after a failure. Callers that arrive together share one request. See [Time source](../decisions/2026-12-02-time-source.md) |
| **M6.** The README overstated the protections on phone control and understated the request volume | `README.md` | Corrected. The README now lists what the protections do, states plainly what they do not stop and gives the daily request and store command volumes for a sign and for each connected phone |

## Low

| Finding | Where | Resolution |
| --- | --- | --- |
| **L1.** An event's address was not checked for `https` before becoming a link and a QR code | `src/lib/events.ts` | An event whose address does not begin with `https://` is dropped. Event images are held to the same rule |
| **L2.** The request body size was checked only after reading it, and any content type or origin was accepted | `src/app/api/control/route.ts` | The declared length is checked before the body is read, and the actual length again afterwards, against a limit of 600. The content type must be JSON. A request from a page on another site is refused. Requests with no `Origin` header, which do not come from a web page, are accepted |
| **L3.** No Content-Security-Policy | `next.config.ts` | Every response now carries a Content-Security-Policy and four further hardening headers. Scripts, styles, fonts and connections are limited to the site itself, with inline scripts and styles allowed; images may also come from `https` addresses, which event images need |
| **L4.** The phone and the sign could disagree on the featured event | `src/lib/control.ts`, `src/app/api/control/route.ts`, `src/components/Screen.tsx`, `src/app/join/Controller.tsx` | The route's answers carry the server's time, and the phone uses it to decide which events have started. The route accepts only events that are listed and have not started. If the sign or a phone is told to feature an event it has not heard of, it fetches the list again |
| **L5.** Wording claimed that "nothing is stored" | `README.md`, `src/app/api/control/route.ts`, `src/app/join/Controller.tsx` | The wording now says that nothing that identifies a person is kept, and the README describes exactly what is kept and for how long |
| **L6.** Inline styles lacked the `dynamic-style` marker | `src/components/Screen.tsx` | Each of the three places that use inline styles carries a `dynamic-style` comment giving the reason |
| **L7.** The deploy step assumed a git repository | `README.md` | The step now gives both routes: a git repository imported into Vercel, or the Vercel command line tool. It notes that the project is not yet a git repository |
| **L8.** Page metadata was streamed outside the head | `next.config.ts` | The title, description and noindex instruction are now sent in the head for every visitor |
| **L9.** The carousel default of 12 seconds was below the accessibility recommendation | `src/app/page.tsx`, `.env.example`, `README.md` | The default is now 20 seconds, the lower end of the range recommended in the [accessibility evaluation](2026-12-02-accessibility.md) |
| **L10.** Guest labels could repeat, and the smoke test used a hardcoded join code | `src/app/api/control/route.ts`, `scripts/smoke.mjs` | A phone's label is now taken from its random id. The smoke test reads the join code from the `NEXT_PUBLIC_JOIN_CODE` setting |

## Quality gates

Results after the fixes, on December 3, 2026.

| Gate | Result |
| --- | --- |
| Production build | Pass |
| Typecheck | Pass |
| Lint | Pass |
| Smoke test | 30 of 30 |
| Sa11y | No errors. One warning on the sign, asking to confirm that an event image is decorative |
| Keyboard pass on the phone page | Every control reachable, with a visible focus ring and no trap |

Lighthouse, mobile:

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Sign (`/`) | 99 | 100 | 100 | 63 |
| Phone page (`/join`) | 100 | 100 | 100 | 63 |

The SEO score is low on purpose: both pages are marked noindex so that search engines do not list them.

Notes on these results:

- The smoke test ran against the in-memory store, not a Redis store.
- The Sa11y warning is expected. The image is treated as decorative for the reasons given in the [accessibility evaluation](2026-12-02-accessibility.md).
- The typecheck and lint gates were run again while this record was prepared and passed. The other results are recorded as reported from the December 3 run.

## What remains open

1. **The Redis store path has not run against a real store.** The store code is written to the store's REST interface, and every test so far used the in-memory fallback. Phone control must be tested on the first deployment that has a store.
2. **The time zone fix (H2) was not proved by a test.** It was checked by reasoning and by one run in a process set to UTC, not by a test that fails before the fix and passes after it.
3. **A determined person on a shared network address can still disrupt phone control.** The limits count requests by network address, and everyone on the same campus network can appear as one address. Such a person could fill the cap of 60 phones or hold one event on the sign. Neither exposes anything or changes any data. Closing this needs real sign-in, which the prototype leaves to LibCal by design.
4. **The Content-Security-Policy still allows inline scripts.** The framework needs them to start the page.
5. **Not tested with a screen reader on a real phone, or on the real display.** The accessibility results come from automated tools, a keyboard pass and a manual review.

### Limits noted while confirming the resolutions

These are not new findings from the review. They are boundaries of the fixes above, recorded so that nobody assumes more than the code does.

- **H3** detects Vercel specifically. Another host that runs several instances with no store configured would still use per-instance memory. Later on December 3, 2026, when hosting was reopened, the check was widened to Netlify and hosts built on AWS Lambda, and a `CONTROL_STORE` setting was added for hosts the code cannot recognize. For **M3**, the Vercel header is now read only on Vercel, and a proxy's header can be named in `CLIENT_ADDRESS_HEADER`. See [Hosting](../decisions/2026-12-03-hosting.md).
- **M2** covers a failure inside a page. A failure in the outermost layout would show the framework's default error page, which does not reload. The reload for a new build depends on the control route answering, so a sign whose phone control is offline does not pick up a new build by itself.
- **L2** measures the body in characters after reading it, which for unusual text can differ slightly from its size in bytes.
- **L10** labels are four characters long, so two phones can occasionally share a label. The label is for display only and plays no part in telling phones apart.

## Related documents

- [04 - Phone control](../04-phone-control.md)
- [05 - Deployment and operations](../05-deployment-and-operations.md)
- [06 - Coding standards](../06-coding-standards.md)
- [Accessibility evaluation, December 2, 2026](2026-12-02-accessibility.md)
- [Events source](../decisions/2026-12-02-events-source.md)
- [Phone control transport](../decisions/2026-12-02-phone-control-transport.md)
- [Time source](../decisions/2026-12-02-time-source.md)
