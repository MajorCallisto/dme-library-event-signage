# Events source: LibCal's public list endpoint

| | |
| --- | --- |
| **Status** | Accepted for the proof of concept. To be confirmed with Library systems before any production use |
| **Authors** | DME Lab, TMU Libraries |
| **Supersedes** | None |
| **Implemented in** | `src/lib/events.ts`, `src/app/api/events/route.ts`, `src/data/sample-events.json` |

## Context

The sign shows upcoming TMU Libraries workshops and events, and every event shown needs an address and a QR code that take a learner to the page where they sign up. The Libraries already publish these events in LibCal, at `calendar.library.torontomu.ca`, so the question is how the sign reads them.

The proof of concept had to work without waiting for credentials or for changes to LibCal, and it had to show live data: seats left, times and places as they stand now.

## Options

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| LibCal's public JSON list endpoint (chosen) | Request `ajax/calendar/list` for each calendar id. This is the endpoint the public calendar page itself calls to fill its list | No key or account. Structured JSON with the fields the sign needs, including seats left and the event's address. Works today | Not a documented interface: its address, parameters and field names can change without notice. No stated terms for automated use |
| Authenticated LibCal API | Request events through the documented LibCal API with credentials issued by Library systems | Documented and supported. Would also allow registering from the phone without leaving the page | Needs credentials and an agreement with Library systems. A secret to store and rotate. Not available at the time of the prototype |
| RSS or iCal feed | Read a calendar feed and convert its entries | A published, stable format meant for reuse | Feeds of this kind are built for calendar entries and normally carry no seat counts or registration state, which the sign shows. Not evaluated in detail for this calendar |
| Scraping the calendar's HTML pages | Fetch the public pages and extract events from the markup | No key. Sees exactly what the public sees | The most fragile option: any change to the page design breaks it. Heavier requests and more parsing code |

## Decision

The prototype reads events from LibCal's public JSON list endpoint, `ajax/calendar/list`, with one request for each calendar id in the `LIBCAL_CALENDAR_IDS` setting (8236, "TMU Libraries Workshops", by default).

To be exact about what is and is not in use:

- The prototype uses the JSON list endpoint.
- It does not scrape HTML pages.
- It does not use the authenticated LibCal API, and it holds no LibCal credentials.

Sign-up is not handled by the prototype. Each event's address, as LibCal returns it, becomes a link and a QR code, and the learner signs up on LibCal under their own TMU login.

## Rationale

1. **It works with no credentials.** A proof of concept could be shown with live data on the first day, with nothing to request, store or protect.
2. **It returns what the sign needs.** The response is JSON and includes the title, start and end times, place, whether the event is online, whether registration is on, seats and seats left, a short description, the presenter and the event's address. See [LibCal data source](../research/libcal-data-source.md) for the fields and how each is read.
3. **It is the same data the public page shows.** The endpoint feeds the public calendar list, so the sign and the calendar page agree.
4. **The other options were either unavailable or weaker.** The authenticated API is the better long-term route but depends on Library systems. A feed would likely lose the seat counts. Scraping HTML carries the same risk of unannounced change as the JSON endpoint, with more code and less structure.

## Consequences

- **The main risk is that the endpoint is undocumented.** Nothing commits LibCal to keeping its address, parameters or field names. A change could arrive with a LibCal release and without notice.
- **The bundled sample covers an outage, not a format change.** If a request fails, times out after eight seconds, returns an error status or returns something that is not JSON, the sign shows the saved snapshot in `src/data/sample-events.json` and says "Showing saved sample events" in the footer. If LibCal instead keeps answering with JSON in a different shape, the fallback does not help: renamed fields lead to events being dropped silently and the sign showing an empty list, and a response with no `results` list makes a loading sign fall back to the holding page described in [the code audit](../audits/2026-12-03-code-audit.md). Nothing alerts anyone in either case.
- **The sample ages.** The snapshot holds events up to March 18, 2027. The sign lists only events that have not started, so during a long outage the fallback list shrinks and is empty after that date.
- **One failed calendar fails them all.** With more than one calendar id configured, a failure on any one of them switches the whole list to the sample.
- **Only the first 100 events of each calendar are read.** The request asks for one page of 100 and does not follow further pages. This is ample for a sign that shows the next four events.
- **Freshness.** Results are cached for five minutes on the server, and the sign asks for the list every five minutes (both by default; since December 3, 2026 the interval is set by `EVENTS_REFRESH_SECONDS`), so seat counts on the sign can lag LibCal by several minutes.
- **Registering from the phone is out of scope.** It would need the authenticated API. It stays an open question in [the plan](../planning/01-plan.md).
- **Before production use,** Library systems should confirm whether this endpoint may be relied on, or issue credentials for the authenticated API. The questions are listed in [LibCal data source](../research/libcal-data-source.md#open-questions-for-library-systems). Moving to the authenticated API would change `src/lib/events.ts` only, since the rest of the app works from the converted event list.

## Related documents

- [02 - Events data](../02-events-data.md)
- [07 - API contracts](../07-api-contracts.md)
- [LibCal data source](../research/libcal-data-source.md)
