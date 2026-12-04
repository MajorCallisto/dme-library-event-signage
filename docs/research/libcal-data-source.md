# LibCal data source

What is known about the LibCal list endpoint as the Library Events Signage prototype uses it. The decision to use it is recorded in [Events source](../decisions/2026-12-02-events-source.md).

This note separates three kinds of statement:

- **Implemented:** what the prototype's code does, checked against `src/lib/events.ts` and `src/lib/format.ts`.
- **Observed:** what was seen in LibCal's responses in early December 2026, including the snapshot saved in `src/data/sample-events.json`.
- **Assumed:** what the prototype relies on without confirmation from LibCal's documentation or from Library systems.

## Summary

| Statement | Basis |
| --- | --- |
| The endpoint answers without a key or a login | Observed |
| The response is JSON with a `results` list of events | Observed |
| The endpoint is the one the public calendar page calls | Recorded during development. Not re-checked for this note |
| Times are Toronto local time with no time zone | Observed in format, assumed in meaning |
| The endpoint will keep its address, parameters and field names | Assumed. It is not a documented interface |
| Automated requests at the prototype's rate are acceptable | Assumed. Not confirmed with Library systems |

## The request

Implemented. The prototype sends one `GET` request for each configured calendar:

```
{LIBCAL_BASE}/ajax/calendar/list?c={calendar id}&date=0000-00-00&perpage=100&page=1&audience=&cats=&camps=&inc=0
```

`LIBCAL_BASE` is `https://calendar.library.torontomu.ca` by default.

| Parameter | Value sent | Meaning | Basis |
| --- | --- | --- | --- |
| `c` | A calendar id, for example `8236` | Which calendar to list | Observed: the events returned belong to that calendar |
| `date` | `0000-00-00` | No specific date, so the list starts from today | Assumed from the results, which begin with current events |
| `perpage` | `100` | Events in one page | Assumed from the name. The saved snapshot holds 20 events, so the limit has not been reached |
| `page` | `1` | Which page | Assumed from the name. The prototype never asks for a second page |
| `audience` | empty | Audience filter, not applied | Assumed |
| `cats` | empty | Category filter, not applied | Assumed |
| `camps` | empty | Campus filter, not applied | Assumed |
| `inc` | `0` | Not known | Assumed. Sent because the public page sends it |

Other details of the request, all implemented:

- Headers: `Accept: application/json` and a `User-Agent` that identifies the sign, `TMU-Library-Events-Signage/0.1`.
- Time limit: eight seconds.
- Caching: the server keeps the result in memory for `EVENTS_REFRESH_SECONDS` (300 seconds by default), so on one long-running server LibCal sees about one request for each calendar every five minutes by default, however many signs and phones are connected. A host that runs several instances keeps one copy in each. See [02 - Events Data](../02-events-data.md#refresh-and-caching).
- Several calendars are requested at the same time and their events merged into one list, sorted by start time.

## The response

Observed. The response is a JSON object with a `results` list. Each entry is one event.

### Fields the prototype reads

| Field | Observed form | How the prototype interprets it |
| --- | --- | --- |
| `id` | Number | Converted to text and used as the event's identity |
| `title` | Text | HTML tags and common HTML entities are removed and spaces tidied |
| `startdt` | `YYYY-MM-DD HH:MM:SS` | The space is replaced with `T`. An event with no start is dropped |
| `enddt` | `YYYY-MM-DD HH:MM:SS` | As for the start. If missing, the start is used |
| `url` | `https://calendar.library.torontomu.ca/event/{id}` | Becomes the sign-up link and QR code, unchanged. An event whose address does not begin with `https://` is dropped |
| `location` | Text, empty for online events | Shown as the place. If empty: "Online" for an online event, otherwise "TMU Libraries" |
| `online_event` | `true` or `false` | Marks the event as online or in person. The code also accepts `"True"`, `"true"`, `1` and `"1"` |
| `registration_enabled` | `true` or `false` | Decides the wording about seats and whether the button says "Sign up" or "Details" |
| `seats` | Number, or `null` when registration is off | Read but not shown |
| `seatsleft` | Number, or `null` when registration is off | Shown as "19 seats left", "1 seat left" or "Full" at zero or below |
| `shortdesc` | Text, sometimes ending in "..." where LibCal has shortened it | Cleaned as for the title and shown as the description |
| `presenter` | Text | Cleaned and shown as "With ..." |
| `calendar` | Text, for example "TMU Libraries Workshops" | Read but not shown |
| `categories_arr` | List of objects with `cat_id`, `name` and `color`, sometimes empty | The names are read but not shown |
| `featured_image` | Not present in the saved snapshot. Seen on some live events during the accessibility evaluation | Shown beside the featured event if it begins with `https://`, otherwise ignored |
| `featured_image_alt_text` | Not present in the saved snapshot | Used as the image's alt text. Usually empty, in which case the image is treated as decorative |

### Fields returned but not read

Observed in the saved snapshot: `campus`, `calendar_id` and `audiences` (a list of objects with `id`, `name` and `color`).

### Interpretation that rests on assumption

- **Registration off means drop-in.** When `registration_enabled` is false the sign says "Drop in, no sign-up needed". LibCal does not say this; an event with registration switched off could also be closed, invitation-only or registered elsewhere.
- **Registration on with no seat count** is shown as "Sign-up required". This case has not been observed.
- **`seatsleft` at zero means full.** Whether LibCal offers a waiting list in that case is not known to the prototype.

## Times and time zones

- **Observed:** `startdt` and `enddt` carry a date and a time with no time zone or offset.
- **Assumed:** they are Toronto local time, the same as the public calendar page shows. This matches the events checked by eye but has not been confirmed by Library systems.
- **Implemented:** because the times have no zone, the prototype never converts them to a moment in time. It formats the current time as Toronto local time in the same form and compares the two as text. This gives the same answer whatever time zone the server or the player is set to. An event stays in the server's list until 30 minutes after its end, and the sign and the phone page list an event only until its start.
- **Not tested:** the hour that repeats or is skipped at a daylight saving change. Library events are not normally scheduled then.

## Calendars

| Id | Calendar | Basis |
| --- | --- | --- |
| 8236 | "TMU Libraries Workshops". The default | Observed: the id and name appear in the responses |
| 8225 | The DME Lab calendar | Taken from the project's settings notes. Not re-checked for this note |

`LIBCAL_CALENDAR_IDS` takes a comma-separated list, so adding the DME Lab calendar is one setting: `8236,8225`. No code change is needed. With more than one calendar configured, a failure on any one of them switches the whole list to the saved sample.

## What was observed in early December 2026

From the saved snapshot of calendar 8236 and from the live sign during development:

- **The calendar was sparse.** The snapshot holds 20 events between December 3, 2026 and March 18, 2027. Three fall in December, and the next after those is on January 21, 2027.
- **Most events were online.** Of the 20, 18 were online and two were in person (in LIB 387 and LIB 272A).
- **Nearly all took registration.** Registration was on for 19 of the 20, with 25 to 75 seats each. The one event with registration off had no seat counts.
- **Descriptions arrive shortened,** with an ellipsis added by LibCal.
- **Some events carry an image,** and some of those images contain words, such as a badge name or a poster. See the [accessibility evaluation](../audits/2026-12-02-accessibility.md).

A sign in the building that mostly lists online events weeks away is a content question as much as a technical one. It is raised in [the plan](../planning/01-plan.md) under open questions.

## How the prototype behaves when LibCal does not answer as expected

Implemented, and checked by reading the code. None of these cases has been seen in practice.

| What happens | What the sign does |
| --- | --- |
| LibCal cannot be reached, times out or answers with an error status | Shows the saved sample and says "Showing saved sample events" in the footer |
| LibCal answers with something that is not JSON | The same |
| LibCal answers with JSON that has a `results` list, but the fields have new names | Drops every event it cannot read. The sign shows "No upcoming events to show", with no warning |
| LibCal answers with JSON that has no `results` list | A sign that is loading fails and shows the holding page, which reloads every 30 seconds. A sign that is already running keeps the list it has, since its refresh fails |

The saved sample protects against an outage. It does not protect against a change of format.

## Registration

Observed on December 4, 2026, with public `GET` requests only; no registration was submitted. The full findings and the choices made from them are in [Touch on the sign and direct sign-up](../decisions/2026-12-04-touch-and-direct-sign-up.md).

| Statement | Basis |
| --- | --- |
| The event page refuses to be shown inside another site's page | Observed: `X-Frame-Options: deny` on [an event page](https://calendar.library.torontomu.ca/event/4085774) |
| Registration needs no TMU login: the form asks for a first and last name, a TMU email address and the event's own questions | Observed in the event page's form |
| The form sits behind "Begin Registration", in an element with the id `event-pre-registration`, and a link ending `#event-pre-registration` opens the page at that point | Observed; the prototype's sign-up links rely on it (`signUpUrl` in `src/lib/format.ts`) |
| The form posts to `/ajax/event/begin/{id}` and `/ajax/event/submit/{id}` | Observed in the page's script. Not documented and not used by the prototype |
| The LibCal API, version 1.1, is present on the TMU site and protected by OAuth client credentials | Observed: `/1.1/events` answers 403 without a token and `/1.1/oauth/token` asks for a POST. The documentation (`/admin/api`) needs a LibApps staff login. An open project, [UCLA Library's libcal-proxy](https://github.com/UCLALibrary/libcal-proxy), uses the same token endpoint with administrator-issued credentials |
| The API can register a learner for an event | Assumed from the API's purpose. To be confirmed in the TMU site's API documentation |

## Open questions for Library systems

1. **Is the endpoint stable?** Is `ajax/calendar/list` something the Libraries or the vendor expect to keep working in its present form, and would anyone be told before it changed?
2. **Is there an approved API route?** Can the project be issued credentials for the documented LibCal API, and under what conditions? The API is present on the TMU site (see Registration above). It would also allow registering from the phone page, which needs a privacy review first.
3. **What request rate is acceptable?** The prototype makes about one request for each calendar every five minutes. Is that acceptable, and is there a limit or a preferred way to identify the sign in its requests?
4. **Are the times always Toronto local time?** Including for online events.
5. **What does registration off mean in practice?** Is "Drop in, no sign-up needed" a fair description of those events?
6. **Which calendars should the sign show?** The Libraries calendar alone, the DME Lab calendar as well or others.

## Related documents

- [02 - Events data](../02-events-data.md)
- [07 - API contracts](../07-api-contracts.md)
- [Events source decision](../decisions/2026-12-02-events-source.md)
- [Code audit, December 3, 2026](../audits/2026-12-03-code-audit.md)
