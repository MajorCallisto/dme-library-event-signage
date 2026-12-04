# Time source: an open time server with fallbacks

| | |
| --- | --- |
| **Status** | Accepted |
| **Authors** | DME Lab, TMU Libraries |
| **Supersedes** | None |
| **Implemented in** | `src/app/api/time/route.ts`, `src/components/Screen.tsx`, `src/lib/format.ts` |

## Context

The sign shows the date and time in its header, and it uses the time to decide which events count as "next": only events that have not started are listed. A wrong clock is therefore more than a cosmetic fault. A clock that runs fast hides an event before it begins, and a clock that runs slow keeps advertising one that is under way.

The sign will run in a browser on a media player behind a display. Which player that will be is not yet decided, and players of this kind are often left unattended for long periods, sometimes without reliable clock synchronization.

## Options

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| Display device clock | Use the clock of the browser on the player | Nothing to build. Works with no network | Depends on a device nobody watches. A wrong clock or a wrong time zone on the player would show on the sign and change which events are listed |
| Server clock | The sign asks its own server for the time | One clock for every sign. Hosted servers normally keep good time | Still a single unverified clock. Depends on whichever machine happens to run the app, which for local or on-premises use may be no better than the player |
| Open time server with fallbacks (chosen) | The server asks an open time service, and the sign asks the server. If the time service fails the server's clock is used, and if the server fails the device's clock is used | An independent reference. The sign always has a time to show, whatever fails. The source in use is reported, so a fallback can be seen | One more outside dependency, which the fallbacks and the caching keep small. Slightly more code |

## Decision

The sign takes its time from an open time server through its own route, `/api/time`, with two fallbacks. The time server is `timeapi.io` by default and can be changed with the `TIME_API_URL` setting.

### The fallback chain

1. **Time server.** `/api/time` asks the time server for the current time and answers with it.
2. **Server clock.** If the time server cannot be reached, answers with an error, takes longer than four seconds, returns something that cannot be read as a time or returns a time more than a day away from the server's own, the route answers with the server's system clock instead and names its source as `system`.
3. **Device clock.** If the sign cannot reach `/api/time` at all, or gets no usable answer within eight seconds, it uses the clock of the device it is running on and names its source as `device`.

The source in use is written on the page as the `data-time-source` attribute of the sign's main element, where a technician or a test can read it. It is not shown to passers-by.

### Caching, as implemented

- **The time server is asked at most once a minute.** The route measures the difference between the time server and the server's own clock, allowing for half the round trip of the request. For the next 60 seconds it answers every caller with the server's clock corrected by that difference, without contacting the time server.
- **After a failure it waits 15 seconds** before trying the time server again, and answers from the server's clock in the meantime.
- **Callers that arrive together share one request** to the time server.
- **The sign asks `/api/time` when it loads and every ten minutes after that.** Between those times it advances its own clock by the measured difference and refreshes the displayed time every ten seconds.

The time is always displayed in Toronto time (`America/Toronto`), whatever time zone the player or the server is set to.

## Rationale

1. **The sign should not depend on a device nobody watches.** An independent reference removes the player's clock from the picture in normal running.
2. **A sign must always show something.** With two fallbacks, no single failure leaves the sign without a time or stops it listing events.
3. **The outside dependency is kept small.** The time server sees at most one request a minute from a running server, however many signs or tests call the route. The route keeps working when the time server does not.
4. **Going through the app's own route keeps the browser simple.** The sign only talks to its own address, which also lets the Content-Security-Policy restrict connections to that address.

## Consequences

- **Accuracy is to the second, not better.** The correction allows for network delay only roughly. That is ample for a clock that shows hours and minutes and for deciding whether an event has started.
- **The measurement lives in the memory of the server process.** Where a host runs several instances, each one measures for itself, so the time server may see up to one request a minute for each running instance.
- **A third party is in the loop.** `timeapi.io` is a free public service with no agreement behind it. If it becomes unreliable, change `TIME_API_URL` to another service that returns JSON with `utc_time`, `datetime` or `unixtime`; no code change is needed.
- **Phone control uses the server's clock, not the corrected time.** The control route and the phone page decide whether an event has started from the server's own clock. If the server's clock and the time server ever differ noticeably, the sign and a phone could disagree for that margin about an event that is just starting. On a managed host this difference is expected to be negligible.
- **A fallback is silent.** Nothing alerts anyone when the sign is running on the server's or the device's clock. The attribute described above is the only indication.

## Related documents

- [03 - Sign display](../03-sign-display.md)
- [07 - API contracts](../07-api-contracts.md)
- [Code audit, December 3, 2026](../audits/2026-12-03-code-audit.md)
