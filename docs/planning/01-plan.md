# 01 - Plan

Library Events Signage: a proof of concept, December 2, 2026, of a portrait events sign for the main Library, fed by LibCal, in the Libraries' main branding, with a sign-up address and QR code for the featured event and phone control as a bonus.

## Goal

Someone walking past can see what is on, and act on it in one step: scan a code or read a short address, and land on the LibCal page for that event.

## What the prototype does

| Part | Status |
| --- | --- |
| Portrait sign (1080 x 1920) showing the next four events, one of them featured | Done |
| Sign-up address in plain text and a QR code for the featured event | Done |
| Live data from LibCal calendar 8236, refreshed every five minutes by default, with a saved fallback | Done |
| Phone joins with a code and drives the screen: pick, Previous, Next, filter | Done |
| Sign-up from the phone, on LibCal, under the person's own TMU login | Done |
| Liquid layout for any display, clock from an open time server, official logo | Done |
| A plain Next.js app with no custom server that does not depend on one host; phone control over plain requests, with a Redis store or the server's own memory | Done; not yet deployed anywhere and not yet run against a real store |
| End-to-end smoke test (30 checks) | Done, passing with the in-memory store |
| Code audit: every finding addressed on December 3, 2026 | Done; open items listed in the audit |

## Decisions

| Decision | Choice | Rationale | Record |
| --- | --- | --- | --- |
| Which events | LibCal calendar 8236, "TMU Libraries Workshops" | It is the main Library's calendar; DME workshops (8225) can be added with one setting | |
| Events source | LibCal's public JSON list endpoint, with a saved sample as the fallback | Works today with no credentials and returns what the sign needs. The endpoint is undocumented, which is the main risk | [Events source](../decisions/2026-12-02-events-source.md) |
| Sign-up | Link and QR code to the LibCal event page | Works today with no credentials; LibCal handles TMU sign-in and registration | |
| Phone "login" | Join with a code only | No personal data on a public screen; real sign-in stays with LibCal | |
| Shared control | Whatever any phone picks is featured for everyone; filters apply to everyone | One screen has one picture; simple to understand at a glance | |
| Phone control transport | Plain requests to one route, with the sign checking every second while a phone is connected, and a small Redis store | Chosen so that the prototype could run entirely on Vercel, which does not host socket servers. It also runs unchanged on a single local server, where the store can be the server's memory. Costs about a second of delay and a steady stream of requests. Replaces the earlier WebSocket relay version, kept in `archive/thirdwave/` | [Phone control transport](../decisions/2026-12-02-phone-control-transport.md) |
| Clock | An open time server, falling back to the server's clock and then the display's own | The sign does not depend on the clock of an unattended player, and always has a time to show | [Time source](../decisions/2026-12-02-time-source.md) |
| Controller style | List and buttons, not point-and-shoot | A vertical list suits tapping; no calibration, and it works on any phone | |
| Hosting | Online hosting preferred (Vercel or any Node.js host, at a public HTTPS address); provider not yet chosen. A local server behind the display remains a documented fallback, and the code stays host-neutral | The project owner's decision. Phones reach the phone page over the internet, so campus network reachability stops being a question, and nothing behind the display needs maintaining | [Hosting](../decisions/2026-12-03-hosting.md) |
| Branding | TMU Blue and TMU Gold, black or white type, sentence case, Arial standing in for Replica Std | Follows the brand guide with what is licensed for this machine | |

## Open questions

1. **Which host and who owns the account.** Online hosting is preferred. Still open: which provider (Vercel or another Node.js host), who owns the hosting account and the store account, which public address the footer code points to and which display and player load it. See [Hosting](../decisions/2026-12-03-hosting.md).
2. **Whether the player's browser is new enough.** The sign needs Chrome or Chromium 111 or later, and on an online host the display also needs outbound internet access. A BrightSign player needs BrightSignOS 9.1 or later. Nothing has been tested on a Raspberry Pi or a BrightSign player. See [Display players and browser support](../research/display-players-and-browser-support.md).
3. **Whether phones can reach a local server, only if a local fallback is used.** If the server runs on a device behind the display instead of online, phone control works only where campus Wi-Fi lets phones reach that device.
4. **Which calendars and how far ahead.** The Libraries calendar alone is sparse in December: most events are weeks away and online. Include DME workshops, or other LibCal calendars?
5. **Online events on a physical screen.** Show them, group them separately or default the screen to in person?
6. **Registering from the phone without leaving the page.** Possible through the LibCal API with credentials from Library systems; not built here.
7. **Logo, typeface and signage standards.** A vector version of the official logo for large displays, a Replica web font licence, which must be purchased before production, and a check with University Relations.
8. **The LibCal endpoint.** Whether Library systems consider the public list endpoint stable enough to rely on, or would issue credentials for the documented API. See [LibCal data source](../research/libcal-data-source.md).
9. **Emergency alerts.** TMU Safe alerts take over screens connected to TMU's Appspace signage system, and TMU states that other screens will not display them. Will the sign run as a web page card inside Appspace, or will the digital signage team and Emergency Management agree another way for a standalone sign to show alerts? See [Appspace and emergency alerts](../research/appspace-emergency-signage.md).

## Next steps

0. Choose the online host and the owner of its account, then deploy following [05 - Deployment and operations](../05-deployment-and-operations.md#online-hosting-recommended). Set the public address and the calendars, add the Redis store where the host needs one and test phone control there, which will be the first run against a real store. Confirm what is behind the display and that it can load the address. No environment file exists yet.
1. Review the layout with the Libraries' communications lead and University Relations.
2. Try it on the real display, at the real viewing distance, and test the QR codes from where people stand.
3. Test on an iPhone and an Android phone over campus Wi-Fi.
4. Decide the calendars and the default filter.

## Related documents

- [00 - Executive summary](../00-executive-summary.md)
- [01 - System architecture](../01-system-architecture.md)
- Decision: [Events source](../decisions/2026-12-02-events-source.md)
- Decision: [Phone control transport](../decisions/2026-12-02-phone-control-transport.md)
- Decision: [Time source](../decisions/2026-12-02-time-source.md)
- Decision: [Hosting](../decisions/2026-12-03-hosting.md)
- Research: [LibCal data source](../research/libcal-data-source.md)
- Research: [Display players and browser support](../research/display-players-and-browser-support.md)
- Research: [Appspace and emergency alerts](../research/appspace-emergency-signage.md)
- [05 - Deployment and operations](../05-deployment-and-operations.md)
- Audit: [Accessibility evaluation, December 2, 2026](../audits/2026-12-02-accessibility.md)
- Audit: [Code audit, December 3, 2026](../audits/2026-12-03-code-audit.md)
