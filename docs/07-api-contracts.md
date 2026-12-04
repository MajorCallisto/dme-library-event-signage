# 07 - API Contracts

The application has three routes. This document gives the request shape, response shape, status codes, error messages and limits for each, taken from the TypeScript types in `src/lib/types.ts` and `src/lib/control.ts` and from the route handlers under `src/app/api/`.

These routes serve the application's own pages. They are not a published interface for other systems and may change. All examples use made-up values.

For how the routes fit together, see [01 - System Architecture](01-system-architecture.md). The settings that change these behaviours are in [05 - Deployment and Operations](05-deployment-and-operations.md), conventions for the handlers are in [06 - Coding Standards](06-coding-standards.md) and known defects are in [the code audit](audits/2026-12-03-code-audit.md).

None of the routes needs a key or a login. Only the POST actions are checked, by join code and signed pass (and, for the sign's own `touch` action, by join code and the `TOUCH` setting).

## GET /api/events

No parameters. Rendered on every request and sent with `Cache-Control: no-store`. The server answers from the list it last fetched from LibCal, which it keeps for `EVENTS_REFRESH_SECONDS` (default 300 seconds) and retries after 30 seconds when the sample is being served. Background is in [02 - Events Data](02-events-data.md#refresh-and-caching).

### Response: `EventsData`

| Field | Type | Meaning |
| --- | --- | --- |
| `fetchedAt` | string | ISO 8601 time, in UTC, at which this result was produced |
| `events` | `LibraryEvent[]` | Events sorted by start time, earliest first. Includes events in progress and those that ended within the last 30 minutes |
| `sample` | boolean | `true` when LibCal could not be reached and the bundled sample is being served |

### `LibraryEvent`

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | LibCal event id |
| `title` | string | Event title, plain text |
| `start` | string | Toronto local date and time with no zone, for example `2026-12-04T15:00:00` |
| `end` | string | Same form as `start` |
| `location` | string | Place. "Online" or "TMU Libraries" when LibCal gives none |
| `online` | boolean | Whether it is an online event |
| `registration` | boolean | Whether sign-up is enabled |
| `seats` | number or null | Total seats, when given |
| `seatsLeft` | number or null | Seats remaining, when given |
| `presenter` | string | May be empty |
| `description` | string | LibCal's short description. May be empty |
| `categories` | string[] | Category names. May be empty |
| `calendar` | string | Calendar name. May be empty |
| `image` | string or null | An `https://` image address, when the event has one |
| `imageAlt` | string | Alternative text for the image. May be empty |
| `url` | string | The event's LibCal page, always an `https://` address |

```json
{
  "fetchedAt": "2026-01-01T12:00:00.000Z",
  "sample": false,
  "events": [
    {
      "id": "1234567",
      "title": "Example workshop",
      "start": "2026-01-15T14:00:00", "end": "2026-01-15T15:30:00",
      "location": "Example Room 101", "online": false,
      "registration": true, "seats": 30, "seatsLeft": 12,
      "presenter": "Example Presenter",
      "description": "A short description of the example workshop.",
      "categories": [], "calendar": "Example Calendar",
      "image": null, "imageAlt": "",
      "url": "https://calendar.example.org/event/1234567"
    }
  ]
}
```

### Status codes and limits

The handler always answers 200. A LibCal failure produces the bundled sample with `sample: true`, not an error, and past events are not removed from the sample. The handler defines no error response and applies no rate limit. Times are Toronto local time and must be compared as text, not parsed with a time zone.

## GET /api/time

No parameters. Never cached (`Cache-Control: no-store`). Background is in [02 - Events Data](02-events-data.md#the-time-route).

### Response

| Field | Type | Meaning |
| --- | --- | --- |
| `now` | number | The current time in milliseconds since the Unix epoch |
| `source` | string | The host name of the time server that the reading is based on, or `system` when the server's own clock is being used |

```json
{ "now": 1767268800000, "source": "time.example.org" }
```

### Status codes and limits

The handler always answers 200. A time server failure produces `source: "system"`, not an error. There is no rate limit. However often the route is called, each running server instance asks the time server at most once a minute, or once every 15 seconds after a failure.

## /api/control

Background is in [04 - Phone Control](04-phone-control.md). Every response from this route carries `Cache-Control: no-store`. Every error has the same shape:

```json
{ "error": "A short message fit to show to a person." }
```

### `ControlState`

Returned by GET and by the `join`, `poll`, `set` and `touch` actions.

| Field | Type | Meaning |
| --- | --- | --- |
| `driven` | boolean | `true` while the last change was made within `IDLE_SECONDS` and either at least one phone is connected or that change was a tap on the sign (`touch`) |
| `filter` | `"all"`, `"in_person"` or `"online"` | The filter in force. Always `"all"` when `driven` is `false` |
| `focusId` | string or null | The id of the event to feature. Always `null` when `driven` is `false` |
| `guests` | number | Phones connected now |
| `now` | number | The server's clock in milliseconds since the Unix epoch |
| `build` | string | The server's build id: the id Next.js writes once per build, or the deployment id on Vercel. It does not change on a restart. The sign remembers the first value it receives and reloads when a later one differs. Empty when no build id can be found, for example on a development server, and the sign then never reloads for a new build |
| `theme` | `"tmu-libraries"`, `"dme-puncher"`, `"library"` or `"acid-rave"` | The `THEME` setting the server is running with, read on every request (an unknown value is reported as `"tmu-libraries"`). A sign showing another theme switches to it in place by changing `<html data-theme>`, unless it was opened with a `?theme=` preview. See [03 - Sign Display](03-sign-display.md#themes) |
| `motion` | `"full"`, `"reduced"` or `"off"` | The `MOTION` setting the server is running with. The sign sets `<html data-motion>` to it |
| `touch` | boolean | The `TOUCH` setting: `true` when the sign's display is a touchscreen. The sign draws its tap targets and the sign-up sheet only while it is `true`. See [the decision record](decisions/2026-12-04-touch-and-direct-sign-up.md) |

### GET

No parameters, no join code and no pass. Phones that have gone quiet are tidied out of the record as a side effect.

```json
{ "driven": true, "filter": "in_person", "focusId": "1234567", "guests": 2, "now": 1767268800000, "build": "example-build", "theme": "tmu-libraries", "motion": "full", "touch": false }
```

| Status | Body | When |
| --- | --- | --- |
| 200 | `ControlState` | Normal |
| 503 | `{ "error": "The screen did not answer. Try again in a moment." }` | The store could not be reached, or none is configured on the host |

### POST: checks applied to every action

The body is a JSON object with an `action` and the join `code`. Checks run in this order, and the first failure decides the answer.

| Order | Check | Status | Message |
| --- | --- | --- | --- |
| 1 | If an `Origin` header is present, its host must match the request's host | 403 | "Bad request." |
| 2 | `Content-Type` must include `application/json` | 415 | "Bad request." |
| 3 | `Content-Length`, and the body itself, must not exceed 600 characters | 413 | "Request too large." |
| 4 | The body must parse as a JSON object, not an array or other value | 400 | "Bad request." |
| 5 | `code` must be a string equal to the join code, ignoring case and surrounding spaces | 403 | "That code does not match the screen." |
| 6 | For every action except `join` and `touch`: `guestId` must be a valid, unexpired pass issued by this deployment | 401 | "Join again to continue." |
| 7 | `action` must be `join`, `poll`, `leave`, `set` or `touch` | 400 | "Bad request." |
| Any | The store fails or is not configured | 503 | "The screen did not answer. Try again in a moment." |

Because the pass is checked before the action name, an unknown action sent without a valid pass receives 401, not 400.

### POST action: `join`

```json
{ "action": "join", "code": "ABC123" }
```

Response: `ControlState` plus two fields.

| Field | Type | Meaning |
| --- | --- | --- |
| `guestId` | string | The signed pass, at most 120 characters. Send it with every later request. Valid for 12 hours |
| `label` | string | A display label such as "Guest 1A2B" |

```json
{
  "guestId": "00000000-0000-4000-8000-000000000000.example.EXAMPLE-SIGNATURE-NOT-REAL",
  "label": "Guest 0000",
  "driven": false, "filter": "all", "focusId": null, "guests": 1, "now": 1767268800000, "build": "example-build",
  "theme": "tmu-libraries", "motion": "full", "touch": false
}
```

| Status | Message | When |
| --- | --- | --- |
| 200 | (none) | Joined |
| 429 | "Too many requests. Try again in a minute." | More than 20 joins from one address in the current minute |
| 429 | "The screen is busy. Try again in a moment." | 60 phones are already connected |

### POST action: `poll`

```json
{ "action": "poll", "code": "ABC123", "guestId": "<pass from join>" }
```

Refreshes the phone's last-seen time and answers 200 with `ControlState`. A phone that was dropped for silence is added back, unless that would bring the number connected above 60. In that case the answer is 429 with "The screen is busy. Try again in a moment."

There is no rate limit on `poll` beyond the need for a valid pass. The phone page sends one every 1.5 seconds.

### POST action: `set`

```json
{ "action": "set", "code": "ABC123", "guestId": "<pass from join>", "filter": "online", "focusId": "1234567" }
```

| Field | Type | Rule |
| --- | --- | --- |
| `filter` | string | Required. One of `all`, `in_person`, `online` |
| `focusId` | string or null | Required. `null` sets the filter without choosing an event. A string must be the id of a listed event that has not ended. An event in progress is accepted |

| Status | Body or message | When |
| --- | --- | --- |
| 200 | `ControlState`, with `driven` set to `true` | The change was stored |
| 429 | "Too many requests. Try again in a moment." | More than 40 changes from one address in the current ten-second window |
| 400 | "Bad request." | `filter` is not one of the three values, or `focusId` is missing or is neither a string nor `null` |
| 404 | "That event is no longer listed." | `focusId` is not in the current events, or the event has ended |

### POST action: `touch`

Sent by the sign itself, not by a phone, when a learner taps a row on a touchscreen sign. It needs no pass, because the sign never joins.

```json
{ "action": "touch", "code": "ABC123", "focusId": "1234567" }
```

| Field | Type | Rule |
| --- | --- | --- |
| `focusId` | string | Required, at most 40 characters. The id of a listed event that has not ended |

The filter in force is kept while the sign is driven and set to `all` otherwise. The tap is stored like a pick from a phone, so the sign stays driven for `IDLE_SECONDS` and every phone sees the event.

| Status | Body or message | When |
| --- | --- | --- |
| 200 | `ControlState`, with `driven` set to `true` | The tap was stored |
| 403 | "Bad request." | The server runs without `TOUCH=1` |
| 429 | "Too many requests. Try again in a moment." | More than 40 changes, `set` and `touch` together, from one address in the current ten-second window |
| 400 | "Bad request." | `focusId` is missing, not a string or too long |
| 404 | "That event is no longer listed." | `focusId` is not in the current events, or the event has ended |

### POST action: `leave`

```json
{ "action": "leave", "code": "ABC123", "guestId": "<pass from join>" }
```

Removes the phone from the record at once and answers 200 with `{ "ok": true }`. The phone page sends it with the browser's beacon mechanism as the page closes.

## Limits at a glance

| Limit | Value | Applies to |
| --- | --- | --- |
| Request body | 600 characters | All POST actions |
| Joins | 20 a minute for each address | `join` |
| Changes | 40 every ten seconds for each address | `set` and `touch` |
| Connected phones | 60 | `join`, and `poll` from a dropped phone |
| Pass lifetime | 12 hours | `poll`, `set`, `leave` |
| Presence | A phone is dropped 12 seconds after its last request | The `guests` count |
| Store request time limit | 4 seconds, after which the answer is 503 | All of `/api/control` |

Rate-limit windows are fixed clock windows, not rolling ones: the count resets at the start of each minute for joins and each ten seconds for changes. Addresses are taken from headers set by the host. See [04 - Phone Control](04-phone-control.md#what-these-do-not-stop) for what these limits do not prevent.

