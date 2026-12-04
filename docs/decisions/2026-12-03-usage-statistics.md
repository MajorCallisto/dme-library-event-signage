# Usage statistics: optional Google Analytics on the phone page

| | |
| --- | --- |
| **Status** | Accepted. Off by default. Not to be switched on until the privacy review below is complete |
| **Authors** | DME Lab, TMU Libraries |
| **Supersedes** | None |
| **Implemented in** | `src/lib/ga.ts`, `src/lib/analytics.ts`, `src/middleware.ts`, `src/app/join/Analytics.tsx`, `src/app/join/page.tsx`, `src/app/join/Controller.tsx`, `next.config.ts` |

## Context

The project owner asked for the application to be ready to use Google Analytics if it is set up, specifically to understand how learners use phone control: how many join, how often joining fails and why, what they pick and filter and how often they go on to sign up on LibCal.

The [coding standards](../06-coding-standards.md#privacy) require a documented decision before analytics is added. The phone page also promised that it "keeps no record of who you are", and the security policy allowed nothing from other sites except images.

## Options

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| No analytics | Count joins in the control route's logs, if at all | Nothing sent to a third party | No picture of how phone control is used. Host logs vary by host and include network addresses |
| Google Analytics on every page | One tag in the root layout | Simplest | The sign is a display left running all day: it would swamp the figures and send a steady stream of requests to Google from a public screen |
| Google Analytics on the phone page only, behind a setting (chosen) | Load Google's tag on `/join` only when `GA_MEASUREMENT_ID` is set, with privacy settings fixed in code | Measures what was asked for and nothing else. Off unless deliberately turned on. A restart turns it on or off | A third party receives anonymous usage data once it is on. Needs a privacy review first |

## Decision

Google Analytics 4 is supported on the phone page only, and only when `GA_MEASUREMENT_ID` holds a GA4 measurement id. With the setting absent, the phone page loads no Google script, makes no request to any Google host, sets no cookie and keeps its security policy unchanged. The events and their parameters are listed in [04 - Phone Control](../04-phone-control.md#usage-statistics).

Privacy settings are fixed in code and cannot be loosened by a setting:

- Consent Mode defaults deny advertising storage, ad user data and ad personalization at all times.
- Analytics storage is denied too, so Google Analytics sets no cookie and sends cookieless measurements, unless `GA_STORE_COOKIES` is turned on.
- Google signals and ad personalization are off, and ad click identifiers are redacted.
- The address reported to Google has no query, so the join code in the QR code's address is never sent. No event carries the signed pass, the guest label, the join code or anything a learner types.

### The security policy

The policy for every page is written into the build by `next.config.ts`, but the analytics setting is read when the page is requested, so that a restart and not a new build turns it on. A header fixed into the build cannot follow a setting read at request time. So the build-time rule leaves out `/join`, and a small middleware (`src/middleware.ts`) sends that page's policy on each request: the same build-time policy, with Google's analytics hosts added only while analytics is on. The alternative, a build-time allowance, would have meant both settings had to be present before every build and that a build made with analytics in mind would allow Google's hosts even with analytics off.

The middleware runs for `/join` only, so the sign's frequent requests do not pass through it, and the sign's policy never names Google. Because the two rules never cover the same page, no response carries two policies, which a browser would combine and so block the script.

## Consequences

- **A privacy review comes first.** Switching analytics on, and switching on its cookies in particular, needs a privacy review under TMU's policies. It may also need a privacy notice on the phone page or a consent step, which this application does not provide. See the [pre-launch checklist](../05-deployment-and-operations.md#pre-launch-checklist).
- **The phone page's wording changes with the setting.** With analytics on, its small print says that it collects anonymous usage statistics, in place of "keeps no record of who you are".
- **Session ends are approximate.** The end of a session is reported when the page is closed or left, or when the connection drops. A phone that simply goes to sleep with the page open may never report it.
- **Tests never reach Google.** The smoke test checks by default that neither page makes a request to a Google host, and an opt-in run with a made-up id checks the tag, the events and the privacy settings while answering every Google request itself.
