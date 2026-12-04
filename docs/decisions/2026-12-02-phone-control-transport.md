# Phone control transport: plain HTTP polling with a small Redis store

| | |
| --- | --- |
| **Status** | Accepted |
| **Authors** | DME Lab, TMU Libraries |
| **Supersedes** | The first version of phone control, which used a WebSocket relay behind a custom server. Its files are kept in `archive/thirdwave/`. There is no earlier decision record |
| **Implemented in** | `src/app/api/control/route.ts`, `src/lib/store.ts`, `src/lib/control.ts`, `src/components/Screen.tsx`, `src/app/join/Controller.tsx` |

**Note added December 3, 2026.** This record was written when Vercel was the assumed host, and it is kept as written so that the reasoning stays accurate. Hosting was then reopened and, later the same day, settled in favour of an online host, with the provider not yet chosen: see [Hosting](2026-12-03-hosting.md). The transport decision still stands, because plain HTTP polling of one route suits the preferred online host and every fallback shape. Two points below read differently now:

- **The Redis store is needed only where instances do not share memory.** That includes Vercel and other online hosts of short-lived functions, the preferred direction. On a single long-running server, such as a small PC or a Raspberry Pi behind the display as a fallback, the in-memory store is enough and no store account is needed.
- **A single local server could also host a socket server,** so the first option below is no longer ruled out by the host in that fallback shape. It is still not preferred: polling already works, it is tested and it runs unchanged in every shape.

## Context

A learner can scan a code on the sign, open the phone page (`/join`) and choose which event the sign features. The sign and the phones are separate browsers, so something has to carry "feature this event" and "apply this filter" from a phone to the sign.

The first version carried those messages over WebSockets: a custom Node server sat in front of the Next.js app and proxied socket connections to a relay. That worked on a single machine but meant the prototype could not be deployed as an ordinary Next.js app.

The driver for this decision, at the time, was hosting. The prototype should run entirely on Vercel, with nothing else to operate. Vercel runs the app as short-lived functions and does not host long-lived socket servers, and those functions do not share memory with each other.

## Options

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| WebSocket relay with a custom server | Keep the first version: a custom server proxies WebSockets between phones, the relay and the sign | Changes reach the sign almost instantly. No repeated requests while idle | Cannot run on Vercel. Needs a server that someone keeps running, patched and monitored |
| Plain HTTP polling with a small Redis store (chosen) | Phones and the sign send ordinary requests to one route, `/api/control`. The route keeps one small record in a Redis store that every function can reach | Runs on Vercel as a plain Next.js app with no custom server. One route, easy to test and to reason about. Recovers by itself from a dropped connection | About a second of delay. A steady stream of requests and store commands for as long as a sign is running. One more service to add: the store |
| Hosted realtime service | Phones and the sign subscribe to a channel run by a third-party realtime provider | Near-instant updates without running a socket server | A second external service with its own account, keys and terms. Events about learners' phones pass through a third party. More than this prototype needs |
| Keep the relay on a separate host | Deploy the pages on Vercel and run the socket relay somewhere else | Keeps instant updates. Pages still deploy to Vercel | Two deployments to operate and keep in step. The separate host still needs an owner, a certificate and monitoring |

## Decision

Phone control uses plain HTTP requests to one route, `/api/control`, with the shared state held in a small Redis store reached over its REST interface.

As implemented:

- **A phone** sends one request to join, one every second and a half to stay connected and to see what is on the sign, one for each change and one to leave when the page closes.
- **The sign** asks the same route what the phones want: every second while at least one phone is connected, and every `POLL_IDLE_SECONDS` (3 by default) otherwise.
- **The store** holds one record for the sign: the filter, the featured event, when a phone last acted and a random id with a last-seen time for each connected phone. A phone that stops asking is dropped after 12 seconds. The record clears itself a day after its last use. Short-lived counters limit how often one network address can join or make changes.
- **Without a store,** the state is kept in the memory of the server process. That is correct for local development and for a single server. On Vercel with no store configured, phone control switches itself off and the sign says "Phone control is offline"; the rest of the sign keeps working.

The request and response shapes are described in [07 - API contracts](../07-api-contracts.md), and the protections on the route in [04 - Phone control](../04-phone-control.md).

## Rationale

1. **It meets the driver.** The whole prototype deploys to Vercel as a plain Next.js app. There is no server to run, patch or watch.
2. **The delay is acceptable for this use.** A learner taps an event and looks up at the sign. A change that appears within about a second reads as immediate at that distance.
3. **It is simple to verify.** Every interaction is an ordinary request with an ordinary response, so the end-to-end smoke test can exercise joining, refusals, picking and filtering directly.
4. **It fails safely.** If the route or the store cannot be reached, the sign says phone control is offline and carries on cycling through events by itself. Each request has a time limit, so a stalled connection cannot stop the sign.
5. **The alternatives add operating cost for little gain.** A separate relay host or a hosted realtime service would shave the delay to near zero, which this sign does not need, in exchange for a second system to own.

## Consequences

- **Delay.** Expect up to about a second between a tap and the sign changing while a phone is connected, and up to `POLL_IDLE_SECONDS` before the sign notices the first phone.
- **Request volume.** Polling never stops while a sign is running. With the default settings, one idle sign makes about 29,000 requests a day, and each connected phone adds about 58,000 requests a day for as long as it stays connected. Each request also costs store commands. These volumes should be checked against the hosting plan and the store plan before a sign is left running; raising `POLL_IDLE_SECONDS` lowers the idle figure. The full figures are in [04 - Phone control](../04-phone-control.md#polling-cadence-and-volume).
- **A store is required on Vercel,** and on any other host where instances do not share memory. It is not required on a single long-running server. The store's address and token are settings on the host (`KV_REST_API_URL` and `KV_REST_API_TOKEN`, or the `UPSTASH_REDIS_REST_*` pair). The token is a secret: it lives in the host's settings and is never written into the repository or these documents.
- **The Redis path has not yet run against a real store.** The store code is written to the store's REST interface, and all testing so far used the in-memory fallback. Phone control must be tested on the first deployment with a real store before it is relied on. This is the largest open item from [the code audit](../audits/2026-12-03-code-audit.md).
- **The first version is archived, not deleted.** `archive/thirdwave/` keeps the relay version for reference, with a note on how to restore it. It is not built, linted or run.
- **If instant updates are ever needed,** for example for a game-like interaction, this decision should be revisited. The shapes in `src/lib/control.ts` would carry over to another transport.

## Related documents

- [01 - System architecture](../01-system-architecture.md)
- [04 - Phone control](../04-phone-control.md)
- [05 - Deployment and operations](../05-deployment-and-operations.md)
- [Hosting](2026-12-03-hosting.md)
- [07 - API contracts](../07-api-contracts.md)
- [Code audit, December 3, 2026](../audits/2026-12-03-code-audit.md)
