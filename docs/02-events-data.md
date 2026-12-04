# 02 - Events Data

This document describes where the sign's events come from, how they are shaped and filtered, how time is handled and what the known limits are. The code is in `src/lib/events.ts`, `src/lib/format.ts`, `src/app/api/events/route.ts` and `src/app/api/time/route.ts`.

For the reasoning behind the choice of source, see [the events source decision record](decisions/2026-12-02-events-source.md) and [the LibCal research note](research/libcal-data-source.md). For the JSON served to browsers, see [07 - API Contracts](07-api-contracts.md#get-apievents).

## The LibCal endpoint

Events are read from LibCal's public JSON list endpoint, the same one the public calendar page calls to fill its own list. It needs no key. It is not HTML scraping, and it is not the authenticated LibCal API. It is not a documented interface, so its shape or address could change without notice.

```
GET {LIBCAL_BASE}/ajax/calendar/list?c={id}&date=0000-00-00&perpage=100&page=1&audience=&cats=&camps=&inc=0
```

| Parameter | Value sent | Note |
| --- | --- | --- |
| `c` | One calendar id | From `LIBCAL_CALENDAR_IDS`, default `8236` ("TMU Libraries Workshops") |
| `date` | `0000-00-00` | Sent as shown. The exact meaning is LibCal's and is not documented |
| `perpage` | `100` | At most 100 events are requested per calendar |
| `page` | `1` | Only the first page is read |
| `audience`, `cats`, `camps` | Empty | No audience, category or campus filter |
| `inc` | `0` | Sent as shown |

Other details of the request:

- `LIBCAL_BASE` defaults to `https://calendar.library.torontomu.ca`.
- `LIBCAL_CALENDAR_IDS` is a comma-separated list. One request is made per calendar, in parallel, and the results are combined.
- The request identifies itself with the User-Agent `TMU-Library-Events-Signage/0.1` and asks for JSON.
- The request is abandoned after eight seconds.
- The response is expected to be a JSON object with a `results` array.

## Field mapping

Each LibCal item is mapped to the `LibraryEvent` shape defined in `src/lib/types.ts`.

| `LibraryEvent` field | LibCal field | Mapping |
| --- | --- | --- |
| `id` | `id` | Converted to text |
| `title` | `title` | Cleaned (see below) |
| `start` | `startdt` | The space between date and time becomes `T`, for example `2026-12-04T15:00:00` |
| `end` | `enddt` | Same as `start`. If missing, the start time is used |
| `location` | `location` | Cleaned. If empty: "Online" for an online event, otherwise "TMU Libraries" |
| `online` | `online_event` | True for `true`, `"True"`, `"true"`, `1` or `"1"` |
| `registration` | `registration_enabled` | Same rule as `online` |
| `seats` | `seats` | A number, or `null` when absent or empty |
| `seatsLeft` | `seatsleft` | A number, or `null` when absent or empty |
| `presenter` | `presenter` | Cleaned |
| `description` | `shortdesc` | Cleaned |
| `categories` | `categories_arr` | The trimmed `name` of each entry, or an empty list |
| `calendar` | `calendar` | As given, or empty |
| `image` | `featured_image` | Kept only if it is an `https://` address, otherwise `null` |
| `imageAlt` | `featured_image_alt_text` | Cleaned |
| `url` | `url` | As given. This is the event's LibCal page, where people sign up |

"Cleaned" means HTML tags are removed, a small set of HTML entities is decoded (ampersand, apostrophe, non-breaking space and double quote), runs of white space become one space and the ends are trimmed.

An item is dropped if it has no start time or if its `url` is not an `https://` address. The address becomes a link and a QR code, so it must be a real secure address.

The `seats`, `categories` and `calendar` fields are carried in the data but are not displayed today. LibCal fields such as `campus` and `audiences` are not read.

### How seats are described

| Condition | Text shown |
| --- | --- |
| Registration is not enabled | "Drop in, no sign-up needed" |
| Registration is enabled and no seat count is given | "Sign-up required" |
| No seats left | "Full" |
| Otherwise | "1 seat left" or, for example, "12 seats left" |

## Filtering and ordering

On the server:

1. Items are mapped, and unusable ones are dropped.
2. Events that have ended are removed. This step is skipped when the sample is being shown.
3. Events are sorted by start time, earliest first.

The feed therefore includes events that are in progress. The browser applies the same rule again on its own clock, so an event that ends between two fetches still drops off on time.

## The "next four from now" rule

The sign and the phone page both keep only events whose end time is later than the current time, by the synced clock, re-evaluated each minute. An event stays in the list while it is in progress and disappears at the minute it ends. An event with no end time in LibCal is treated as ending when it starts.

- The sign's list has four rows. With no phone driving it, these are the next four events that have not ended.
- An event that has started and not yet ended is in progress. Its row carries a "Happening now" badge, and so does the featured card and the phone page when it is shown there. It can still be featured, by the carousel or from a phone. See [03 - Sign Display](03-sign-display.md#the-list).
- The featured event is always one of the rows shown, not an extra event.
- When a filter is in force, the rows are the next four that match it.
- The phone page lists up to 14 events. If a learner picks one beyond the fourth, the sign's four rows move down the list so that the chosen event is the last row shown.
- Until the sign has its first time reading, which takes a moment after loading, it works from the full feed.

The control route applies the same rule: it accepts an event that is listed and has not ended, including one in progress, and refuses one that has ended. See [04 - Phone Control](04-phone-control.md#protections).

## Time zone handling

LibCal gives times as Toronto local time with no zone marker. The application never converts them to a moment in time. Instead it writes the current moment as Toronto local time in the same text form (`America/Toronto`, using the platform's time zone data) and compares the two as text.

This matters because a server may run in UTC. Reading LibCal's times with the server's zone would drop events hours early. Daylight saving changes are handled by the time zone data, not by the application.

The clock in the sign's header is also formatted for `America/Toronto`, whatever zone the display is set to.

## Refresh and caching

The refresh interval is set by `EVENTS_REFRESH_SECONDS`: 300 seconds (five minutes) by default, accepted from 30 to 3600. It is read on the server when a page or route is requested, so a change takes effect when the server restarts, with no new build.

| Where | Cadence |
| --- | --- |
| The server | Keeps the list it last fetched from LibCal in memory for `EVENTS_REFRESH_SECONDS`, then asks LibCal again. After a failure, when the sample is being shown, it asks again after 30 seconds. Requests that arrive together share one fetch. The LibCal request also carries the same interval as a hint to the framework's fetch cache, but the sign and the routes are rendered on every request and skip that cache, so the kept list is what limits calls to LibCal |
| `/api/events` | Rendered on every request and sent with `Cache-Control: no-store`. It answers from the server's kept list |
| The sign | Asks `/api/events` every `EVENTS_REFRESH_SECONDS` |
| The phone page | Asks `/api/events` on joining and every `EVENTS_REFRESH_SECONDS` while joined |
| Catch-up | If a phone picks an event the sign has not heard of, or the sign shows one the phone has not heard of, the list is fetched again, at most once every 20 seconds |

A change in LibCal can therefore take up to about twice the interval to reach a sign, about ten minutes with the default: up to one interval on the server and up to one more before the sign next asks.

The kept list lives in the memory of each running server instance. On one long-running server LibCal is asked about once per calendar per interval, however many signs and phones are connected. On an online host that runs several short-lived instances, each instance keeps its own copy, so LibCal may be asked more often. This has not been measured and should be checked on the first deployment.

## The sample fallback

If any calendar request fails, times out or returns an error status, the whole result is replaced by the bundled sample, `src/data/sample-events.json`, and the feed is marked `sample: true`. The sign does not say that it is showing the sample: a failure is no concern of the learners walking past. See [03 - Sign Display](03-sign-display.md#the-footer).

- The sample is a snapshot of 20 events from calendar 8236, dated from December 3, 2026 to March 18, 2027.
- The server's cut-off is not applied to the sample, but the browser still hides events that have ended. After the last sample date the sign would show "No upcoming events to show. Check back soon."
- With more than one calendar configured, a failure of one calendar replaces all of them with the sample.
- A sign that already has events keeps them if its own request to `/api/events` fails.

## The time route

`/api/time` gives the sign a clock that does not depend on the player behind the display. See [the time source decision record](decisions/2026-12-02-time-source.md).

- It asks the time server at `TIME_API_URL` (default `https://timeapi.io/api/v1/time/current/utc`) and measures the difference from the server's own clock, allowing for half the round trip.
- The time server is asked at most once a minute by each running server instance. Between readings the route answers with the server's clock plus the last measured difference. Requests that arrive together share one reading.
- If the time server fails, times out after four seconds, returns something unreadable or is more than a day away from the server's clock, the route answers with the server's own clock and reports the source as `system`. It tries the time server again after 15 seconds.
- The time server may answer with `unixtime` in seconds, or with an ISO 8601 value in `utc_time`, `utc_datetime`, `datetime` or `dateTime`. A value with no zone is taken as UTC.

The sign asks this route at start and every ten minutes. If the route itself fails, the sign uses the display's own clock and records the source as `device`. The source in use is exposed as a `data-time-source` attribute on the sign's main element, which is how the smoke test reads it.

The phone page and the control route do not use the time server. They use the server's own clock, which the control route includes whenever it reports its state.

## Known limits

- The endpoint is undocumented and could change or be withdrawn. The fallback keeps the sign presentable but not current.
- Only the first 100 events per calendar are read.
- Only a few HTML entities are decoded. Others would appear as typed.
- `shortdesc` is LibCal's shortened description and may end in an ellipsis. The full text is on the event page.
- Seat counts are as fresh as the last refresh, so a "seats left" figure can be several minutes old.
- No limit on request rates has been agreed with the LibCal service owner.
