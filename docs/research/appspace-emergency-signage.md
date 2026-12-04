# Appspace and emergency alerts on the sign

This research asks one question: how can the Library events sign make sure that it never misses an emergency alert? TMU's existing digital signage is run on Appspace, and screens connected to it are taken over when a TMU Safe alert is issued. A new sign in the Library must not become a screen that keeps showing workshops during an emergency.

**Status of this research:** a desk study, carried out on December 3, 2026, from public sources only. Nothing has been tried on an Appspace-managed screen, and nobody at TMU has been asked yet. Each finding below is marked:

- **Confirmed:** stated in a public source, cited with its address, or observed directly on a public address on December 3, 2026.
- **Inferred:** a reasonable reading of the sources, not stated by them.
- **Unknown:** not found in any public source. The team that would know is named.

## Summary

- **Feeds into Appspace: yes.** Appspace Broadcasts can be started by a Common Alerting Protocol (CAP) feed that Appspace reads, by activation addresses that another system calls (Singlewire InformaCast is the documented example) or by hand. A broadcast set to "Screen Takeover" fills the whole screen. (Confirmed.)
- **Feeds out of Appspace: none found.** No public Appspace source describes an alert feed, an alert API or an alert webhook that another application could read. Appspace's documented webhooks cover device events only. (Confirmed that none is documented. Whether one exists privately is unknown.)
- **From TMU itself: yes, a public feed exists.** TMU Safe is supplied by AppArmor, and TMU's AppArmor site publishes public RSS and Atom notification feeds titled "Notifications: TMU Safe". The torontomu.ca home page draws its red and yellow alert banners from two AppArmor script feeds. (Confirmed by direct observation. Whether TMU sanctions these feeds for use by a sign is unknown.)
- **TMU states the rule plainly:** a screen "that is not configured using the campus signage tool" will not display urgent alerts. (Confirmed.)
- **Recommendation:** run the sign inside TMU's Appspace, as a web page card on an Appspace-managed screen, so that TMU's existing alert takeover covers it. Treat a standalone sign as acceptable only with the agreement of Emergency Management and the digital signage team, and only with an alert feed built in. See [Recommendation](#recommendation).

## 1. How Appspace handles emergency alerts on screens

### Broadcasts, the current feature

Appspace's alerting feature is now called Broadcasts. Its knowledge base describes Broadcasts as a way to publish "important internal messages" to several channels at once: screens, the Appspace employee app, email, mobile push notifications and messaging apps such as Microsoft Teams and Slack. (Confirmed: [Configure and manage Broadcasts](https://community.appspace.com/broadcasts-119/configure-and-manage-broadcasts-454).)

How a broadcast appears on a screen, per the same article (confirmed):

| Display option | Behaviour |
| --- | --- |
| Screen Takeover | "Broadcasts will takeover the entire screen of the device" |
| Standard | Plays in addition to the scheduled content |
| Notification | Pinned to the bottom third of the screen |

A broadcast can also be marked critical. A critical broadcast "will take precedence over all other broadcasts when activated" and takes priority over all other content. (Confirmed, same source.)

How a broadcast is started (confirmed, same source unless noted):

| Trigger | Direction | Notes |
| --- | --- | --- |
| Manually, from the Broadcasts dashboard | Inside Appspace | Activate, then confirm. Deactivated the same way |
| On a schedule | Inside Appspace | One-off, multi-day or recurring |
| API URL triggers | Another system calls Appspace | Each broadcast has an activation address and a deactivation address, called with a POST request and optionally protected by a token or passcode. The calling system's firewall must allow outgoing traffic to the Appspace cloud |
| Browser trigger | A person calls Appspace | An address or QR code that opens a page with activate and deactivate buttons |
| CAP connector | Appspace reads a feed | Under Settings, Broadcasts Connectors, an administrator adds a CAP connector with "the CAP URL link (.xml format)" obtained from an alerting authority. The article does not describe how often Appspace reads it |
| Singlewire InformaCast | InformaCast calls Appspace | InformaCast Fusion stores the activation and deactivation addresses as "Quick URL" devices and calls them with POST. (Confirmed: [Triggering Broadcasts with Singlewire InformaCast](https://community.appspace.com/broadcasts-119/triggering-broadcasts-with-singlewire-informacast-397)) |

Other mass notification systems:

- **Alertus, Rave, Everbridge and AppArmor:** no Appspace source names any of them. (Confirmed that none is named.) Appspace's article refers generally to integrating "with IPTV providers and emergency alert systems to automatically trigger critical notifications".
- **Inferred:** any system that can publish CAP, or that can make a web request to an address when an alert starts and ends, could start an Appspace broadcast through the CAP connector or the URL triggers. AppArmor's own blog describes its alerting as built to CAP standards and lists RSS feeds among its outputs ([AppArmor blog, May 17, 2018](https://blog.apparmor.com/post/apparmor-alert-s-cap-compliant-notifications)).

### A caution from Appspace itself

Appspace states that Broadcasts are "not a certified emergency-notification system" and recommends a dedicated platform that can trigger an Appspace broadcast. (Confirmed: [Configure and manage Broadcasts](https://community.appspace.com/broadcasts-119/configure-and-manage-broadcasts-454) and [FAQ: Alerts to Broadcasts](https://community.appspace.com/broadcasts-119/faq-customer-information-for-alerts-to-broadcast-690).) That is how TMU appears to use it: TMU Safe is the notification system and screens are one of its channels.

### The older Alerts module

Appspace's earlier Alerts module could also take over "the channel that is currently running on the device" with "a full-screen message", triggered by hand, on a schedule or through activation and deactivation addresses ([Configure alert broadcasts](https://community.appspace.com/channels-120/configure-alert-broadcasts-646)). Appspace says Alerts was phased out at the end of 2023, remains available to customers who already use it and has no automatic migration to Broadcasts ([FAQ: Alerts to Broadcasts](https://community.appspace.com/broadcasts-119/faq-customer-information-for-alerts-to-broadcast-690)). Which of the two TMU uses is unknown.

### Licences and devices

- **Roles:** configuring Broadcasts needs an Account Owner or Publisher role with a Platform User licence. (Confirmed: [Configure and manage Broadcasts](https://community.appspace.com/broadcasts-119/configure-and-manage-broadcasts-454).) Appspace's public product pages do not say which plans include Broadcasts. (Unknown. TMU's digital signage team would know what TMU's subscription includes.)
- **Devices:** Broadcasts reach devices running the Appspace App, including BrightSign from Appspace App 2.54.0, ChromeOS from 2.55.0 and Android, Samsung Tizen and others from 2.68. Broadcasts are not supported on Appspace 8.0 installed on premises. (Confirmed, same source.)

## 2. Can another application read Appspace's alerts?

Be clear about direction: everything documented above is a way **into** Appspace.

| Mechanism | Direction | Usable by this sign? |
| --- | --- | --- |
| CAP connector | Into Appspace (Appspace reads a feed) | No. It is how Appspace learns of an alert, not how it tells others |
| API URL triggers and browser trigger | Into Appspace (others call Appspace) | No |
| InformaCast integration | Into Appspace | No |
| Integration webhooks | Out of Appspace | No. The documented events are device management (registration, unregistration, sync, app update) and device health, behind a feature flag. No broadcast or alert event is documented. (Confirmed: [Creating and managing webhook subscriptions](https://docs.appspace.com/?p=47833), dated July 25, 2025; the page now redirects to Appspace's knowledge base, so the details come from search summaries) |
| An alert RSS, CAP or JSON feed published by Appspace | Out of Appspace | None found in any public source |
| A public Appspace API for reading active broadcasts | Out of Appspace | None found in any public source |

**Conclusion:** no public source shows a way for another application to learn that an Appspace broadcast is active. Appspace appears to be a consumer of alerts, not a publisher of them. (Confirmed that none is documented. Whether TMU's Appspace subscription has a private API that could do this is unknown and would be a question for Appspace through TMU's digital signage team.) The practical source of alerts for a sign outside Appspace is therefore TMU Safe itself, described in section 4.

## 3. Showing this sign inside Appspace

### The Web View card

Appspace shows web pages through a "Web View" card. TMU's own Appspace training lists the Web View card among the cards available to TMU users ([TMU Appspace training](https://www.torontomu.ca/digitalsignage/appspace-training/) and [TMU: Web view card](https://www.torontomu.ca/digitalsignage/appspace-training/cards/webview/)). (Confirmed.)

Its embedding options, per Appspace ([Web View cards](https://community.appspace.com/cards-134/web-view-cards-display-web-views-with-urls-638)) and TMU's training page (confirmed):

| Option | What it does | Relevance to this sign |
| --- | --- | --- |
| Native (built-in) Webview, the default | Hands the address to the device's own browser, which loads the page directly | The likely choice. The page must run in that device's browser |
| Iframe | Embeds the page in a frame. "Only works if the web page allows embedding" | Blocked today. The sign sends `X-Frame-Options: SAMEORIGIN` and a policy that limits framing to its own site. See [05 - Deployment and Operations](../05-deployment-and-operations.md#security-headers) |
| XHR Proxy | Fetches the page through a proxy to work around embedding restrictions | Untested. The sign's own requests to its routes would need to reach the sign's real address |
| Basic Authentication, and Basic Authentication via XHR | For pages behind a username and password | Not needed. The via-XHR option is not supported on BrightSignOS 8.0 and later |

Other points from the same sources (confirmed unless marked):

- **Interactivity:** a "Disable interactivity" option stops clicks and scrolling. The sign needs no touch input, so this is harmless.
- **Refresh:** no refresh interval is documented. A card can reload when the network returns, but only if its manifest sets `ReloadsOnReconnect` to true, which is off by default. The sign refreshes its own data, so a periodic reload is not needed. (Inferred.)
- **Cookies and login:** not covered by Appspace. The sign uses no cookies and no login. It does use session storage to limit its automatic reloads; whether the device's browser allows it inside a card is unknown.
- **HTTPS:** not stated as a requirement. The sign's online address will be HTTPS in any case.
- **Old browsers:** Appspace warns that "many current websites no longer render" on the Chromium 53 and 79 engines in older LG displays and suggests a newer display or an external media player.

### Which devices run Appspace

Appspace certifies its app on BrightSign, ChromeOS, Windows, macOS, Linux, Android, iOS, LG webOS, Samsung Tizen, Amazon Signage Stick and others ([Supported devices](https://community.appspace.com/appspace-app-for-devices-117/supported-devices-appspace-certified-app-for-devices-1489)). (Confirmed.) For BrightSign, the certified releases run from BrightSignOS 8.4.10 (Series 3 and 4) to 9.1 (Series 6), and Series 3 reached end of support in April 2026. (Confirmed, same source.)

**This matters for the sign.** The sign needs Chrome or Chromium 111 or later. An Appspace screen on a BrightSign player running BrightSignOS 8.5 or 9.0 carries Chromium 87 and cannot show the sign, even though Appspace itself runs there. See [Display players and browser support](display-players-and-browser-support.md). Which players and operating systems TMU's Appspace screens use is unknown. TMU's pages say only that the system runs "over 80 screens" ([TMU: Digital signage services](https://www.torontomu.ca/ccs/services/webcontentmgmt/digital-signage/)).

### What would happen in an emergency

If the sign is a Web View card in a channel on an Appspace-managed screen, and TMU's TMU Safe alerts start an Appspace screen takeover, the alert would replace the whole screen, sign included, and the sign would return when the broadcast ends. (Inferred from the Screen Takeover description and TMU's statement that connected screens are "taken over". Not tested.)

## 4. TMU's own emergency notification set-up

### TMU Safe

- **The system:** TMU Safe. "The system is supplied by an external organization called AppArmor." (Confirmed: [TMU Safe](https://www.torontomu.ca/community-safety-security/tmu-safe/).) AppArmor is now a Motorola Solutions product, sold alongside Rave Mobile Safety: apparmor.com redirects to Motorola Solutions. (Confirmed by observation.)
- **Channels:** the TMU Safe app, text messages, email, a website banner, X and digital signage. (Confirmed, same source.)
- **Screens:** "Digital signage will only be used in situations of high severity, such as an active threat situation on campus." "If your department has a screen that is connected to the campus signage tool, your screen will be taken over when an alert is issued." "If you have a digital screen that is not configured using the campus signage tool, it will not display urgent alerts." A department can ask to connect a screen, and Computing and Communications Services then arranges an assessment. An "all clear" alert follows when an issue is resolved. (Confirmed: [TMU Safe: Digital signage](https://www.torontomu.ca/community-safety-security/tmu-safe/digital-signage/).)
- **The campus signage tool is Appspace.** TMU's digital signage pages call Appspace "our digital signage tool" and "the approved signage tool" ([TMU Appspace training](https://www.torontomu.ca/digitalsignage/appspace-training/) and [TMU digital signage](https://www.torontomu.ca/digitalsignage/)). (Confirmed.)
- **Website banner:** red banners are for the most severe incidents, such as active threats, and yellow for others, such as closures and evacuations. Each alert links to a page hosted by AppArmor. (Confirmed: [TMU Safe: Website banner](https://www.torontomu.ca/community-safety-security/tmu-safe/website-banner/).)

**How TMU Safe starts the Appspace takeover is unknown.** It could be AppArmor calling Appspace's activation addresses, a CAP connector, or a person starting the broadcast by hand. The digital signage team and Emergency Management would know.

### Public feeds from TMU Safe

No TMU page mentions a feed. Rave's AppArmor documentation describes notification feeds in RSS 2.0, Atom and a custom format, published at each institution's AppArmor address under `/Notifications/Feeds/`, for "news readers and third-party applications such as digital signage". It also notes that some signage platforms do not accept RSS. (Confirmed from search summaries of Rave's documentation pages, which could not be opened directly: [RSS Alerting Mechanism](https://ravemobilesafety.atlassian.net/wiki/spaces/OT/pages/3303017668/RSS+Alerting+Mechanism). The same summaries say the paths used below are the older ("legacy") form and that newer addresses exist.)

Observed on December 3, 2026 (confirmed by direct requests):

| Address | What it returns |
| --- | --- |
| <https://torontomu.apparmor.com/Notifications/Feeds/RSS/> | RSS 2.0, titled "Notifications: TMU Safe", with no items at the time (no active alert). Open to any site (`Access-Control-Allow-Origin: *`) |
| <https://torontomu.apparmor.com/Notifications/Feeds/Atom/> | The same as Atom, with Toronto Metropolitan University as the author and no entries at the time |
| <https://torontomu.apparmor.com/Notifications/Feeds/Javascript/?AlertID=76> | A small script that fills an element on the page. The torontomu.ca home page loads it for its red banner. Empty at the time, not cached |
| <https://torontomu.apparmor.com/Notifications/Feeds/Javascript/?AlertID=77> | As above, for the yellow banner |

The older address `ryerson.apparmor.com` redirects to `torontomu.apparmor.com`. No CAP or JSON feed was found.

What is not known about these feeds:

- **What an alert looks like in them.** Both feeds were empty, so the shape of an active alert, and whether it carries its severity, could not be seen. A scheduled TMU Safe test would show it.
- **Which alerts they carry.** AppArmor feeds can be limited to groups. Whether these feeds carry every TMU Safe alert or only some, and whether they include test messages, is unknown.
- **How quickly an alert appears and how it is cleared.** Unknown. In some CAP feeds a cancelled message stays visible until removed ([Everbridge support](https://supportcenter.everbridge.com/hc/en-us/articles/19141926845467)), so the all-clear behaviour must be confirmed.
- **Whether TMU allows them to be used this way.** They are public, but they are not offered to departments on any TMU page. Emergency Management would decide.

## 5. If the sign runs outside Appspace

If the sign runs on a standalone browser or player that loads its online address, it is a screen "not configured using the campus signage tool", and TMU says such a screen "will not display urgent alerts". The options:

| Option | How | Pros | Cons |
| --- | --- | --- | --- |
| A. Run inside Appspace (recommended) | The sign becomes a Web View card in a channel on an Appspace-managed screen. TMU's existing takeover covers it | Uses TMU's existing, owned emergency path. No alert logic in the sign. Same rule as every other connected screen. Emergency Management and the signage team stay in control | Needs the signage team's agreement and an Appspace-managed player new enough for the sign (Chromium 111 or later). The framing headers must be revisited if a mode other than native webview is used. The card's behaviour on a lost connection must be tested. The sign becomes subject to TMU's signage guidelines |
| B. Standalone, reading the TMU Safe feed | A server route on the sign reads the TMU Safe feed every few seconds and the sign shows a full-screen alert, in TMU's red banner style, linking to the alert page, until the feed clears | Works on any player and keeps the online hosting decision intact. Uses the same source as the torontomu.ca banner. No Appspace dependency | Needs code and testing that do not exist today. Depends on an undocumented use of a vendor feed that may change (the path is already described as legacy). Alert format, scope, timing and all-clear behaviour unknown. If the sign, its host or its connection fails, the alert is missed with no one aware. TMU has not approved it. Duplicates a function TMU already runs centrally |
| C. Standalone, with Appspace pushing to it | Appspace notifies the sign when a broadcast starts | Would follow TMU's alerts exactly | No public mechanism exists: Appspace's documented webhooks cover device events only. Not possible on current evidence |
| D. Standalone, with TMU Safe calling the sign | AppArmor calls an address on the sign when an alert starts and ends, the way InformaCast calls Appspace | Pushed, so faster than polling | Needs Emergency Management to configure their system for one Library sign, which is unlikely. Needs code. Unknown whether AppArmor supports it |
| E. No alert support | The sign is not allowed as a standalone screen in a public space | Honest and simple. No risk of a sign that appears to be covered but is not | Rules out the standalone player shape. The sign would have to run in Appspace, or not be installed |

Option B could also run as a second layer inside Appspace, but that adds little when Appspace already covers the screen. (Inferred.)

## Recommendation

1. **Plan on option A.** Ask TMU's digital signage team to run the sign as a Web View card on an Appspace-managed screen, connected so that TMU Safe takeovers reach it. This keeps the online hosting decision: Appspace loads the sign's public address. It replaces "any browser or player loading the address" with "an Appspace-managed player loading the address".
2. **Do not install a standalone sign in a public space** until Emergency Management and the digital signage team have agreed an alternative. If they will not, option E applies.
3. **Keep option B as a documented fallback only,** to be built if those teams approve the TMU Safe feed for this use and confirm its format during a scheduled test.
4. **Before choosing a player,** confirm with the signage team which players run TMU's Appspace screens and on which operating system versions, because the sign needs Chromium 111 or later.

No code has been changed as part of this research.

## Questions to take to TMU teams

For the digital signage team (Computing and Communications Services, digitalsignage@torontomu.ca):

1. Can a department add an outside web page, such as this sign at its public HTTPS address, as a Web View card in a channel on a Library screen? Are there policies on outside web content?
2. Which Web View embedding option do you use, and does it load the page directly (native webview) or in a frame?
3. Which players run TMU's Appspace screens, and on which operating system versions? Is there a player on BrightSignOS 9.1 or later, or another player with Chromium 111 or later, that could drive a portrait Library display?
4. Does TMU use Appspace Broadcasts or the older Alerts module, and is the takeover set to Screen Takeover and critical on every connected screen?
5. How is a takeover started: by TMU Safe automatically (URL trigger or CAP connector), or by hand? How quickly does it reach screens, and how is it cleared?
6. What does an Appspace screen show if it loses its network connection during an alert?
7. Is there any supported way for an application outside Appspace to learn that a broadcast is active?
8. What does the assessment for connecting a new departmental screen involve, and is there a cost to the department?

For Emergency Management (em@torontomu.ca) and Community Safety and Security:

1. Must every screen in a public area of the Library show TMU Safe alerts, or is that left to departments?
2. Would a standalone sign be acceptable if it read the public TMU Safe feed and showed alerts full screen? If so, which feed should it use, and does it carry every alert that would take over campus screens?
3. Can the Library observe a scheduled TMU Safe test, so that the format of an active alert and the all-clear can be seen?
4. Is there a sanctioned feed or integration for departmental systems (CAP, RSS or a call to an address), and who would approve its use?

## Sources

Read on December 3, 2026.

Appspace:

- Configure and manage Broadcasts: <https://community.appspace.com/broadcasts-119/configure-and-manage-broadcasts-454>
- Triggering Broadcasts with Singlewire InformaCast: <https://community.appspace.com/broadcasts-119/triggering-broadcasts-with-singlewire-informacast-397>
- FAQ: customer information for Alerts to Broadcasts: <https://community.appspace.com/broadcasts-119/faq-customer-information-for-alerts-to-broadcast-690>
- Configure alert broadcasts (older Alerts module): <https://community.appspace.com/channels-120/configure-alert-broadcasts-646>
- Web View cards: <https://community.appspace.com/cards-134/web-view-cards-display-web-views-with-urls-638>
- Supported devices for the Appspace App: <https://community.appspace.com/appspace-app-for-devices-117/supported-devices-appspace-certified-app-for-devices-1489>
- Creating and managing webhook subscriptions (now redirects to the knowledge base; known from search summaries): <https://docs.appspace.com/?p=47833>

TMU:

- TMU Safe: <https://www.torontomu.ca/community-safety-security/tmu-safe/>
- TMU Safe, digital signage: <https://www.torontomu.ca/community-safety-security/tmu-safe/digital-signage/>
- TMU Safe, website banner: <https://www.torontomu.ca/community-safety-security/tmu-safe/website-banner/>
- Digital signage: <https://www.torontomu.ca/digitalsignage/>
- Appspace training: <https://www.torontomu.ca/digitalsignage/appspace-training/>
- Appspace training, Web view card: <https://www.torontomu.ca/digitalsignage/appspace-training/cards/webview/>
- Computing and Communications Services, digital signage services: <https://www.torontomu.ca/ccs/services/webcontentmgmt/digital-signage/>
- TMU Safe RSS feed (observed directly): <https://torontomu.apparmor.com/Notifications/Feeds/RSS/>
- TMU Safe Atom feed (observed directly): <https://torontomu.apparmor.com/Notifications/Feeds/Atom/>

AppArmor and others:

- Rave Mobile Safety, RSS Alerting Mechanism (answers "not found" to visitors who are not signed in; known from search summaries only): <https://ravemobilesafety.atlassian.net/wiki/spaces/OT/pages/3303017668/RSS+Alerting+Mechanism>
- AppArmor blog, CAP-compliant notifications, May 17, 2018: <https://blog.apparmor.com/post/apparmor-alert-s-cap-compliant-notifications>
- Everbridge, cancelling messages in a CAP feed: <https://supportcenter.everbridge.com/hc/en-us/articles/19141926845467>

## Related documents

- [Hosting](../decisions/2026-12-03-hosting.md)
- [05 - Deployment and Operations](../05-deployment-and-operations.md)
- [Display players and browser support](display-players-and-browser-support.md)
- [01 - System Architecture](../01-system-architecture.md)
- [01 - Plan](../planning/01-plan.md)
