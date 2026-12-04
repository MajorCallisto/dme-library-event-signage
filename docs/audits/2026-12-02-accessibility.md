# Accessibility Evaluation, December 2, 2026

The events sign (`/`) and its phone page (`/join`), checked with Sa11y, Lighthouse and a manual review against WCAG 2.2 level AA. The sign takes no input: nobody can focus, click or type on it, so the criteria about keyboards, focus and forms do not apply to it. They do apply to the phone page.

## Results

| Check | Sign | Phone page |
| --- | --- | --- |
| Sa11y | 0 errors, 1 warning | 0 errors, 0 warnings |
| Lighthouse accessibility | 100 | 100 |

The one Sa11y warning asks for confirmation that the event image is decorative. It is: LibCal rarely carries alt text, and the event's title sits beside the image.

## Contrast (WCAG 1.4.3 and 1.4.11)

Every piece of text is black or white on a brand colour, and all of it passes AA and AAA.

| Pair | Ratio |
| --- | --- |
| Black on white | 21.0:1 |
| Black on the selected row's band | 16.6:1 |
| Black on TMU Gold (date blocks, address bar, join code) | 15.5:1 |
| White on TMU Blue (footer, "Featured" tag) | 8.4:1 |
| TMU Blue line and row edge on white (non-text) | 8.4:1 |
| TMU Blue row edge on the band (non-text) | 6.6:1 |

The selected row's pale band is only 1.3:1 against white, so it is never the only cue: the row also has a TMU Blue left edge, the line from the featured card and the word "Featured".

## WCAG review of the sign

| Criterion | Finding |
| --- | --- |
| 1.1.1 Non-text content | Pass. The logo has alt text. Every QR code is labelled and its address is also printed as text, so nobody needs to scan to get the address. Event images are decorative. |
| 1.3.1 Info and relationships | Pass. One h1, the featured title and "Coming up" as h2, list titles as h3; the list is a real list; the selected row carries `aria-current`. |
| 1.4.1 Use of colour | Pass. Selection is shown by text ("Featured"), a line and an edge, not by colour alone. Online or in person is written out. |
| 1.4.3, 1.4.11 Contrast | Pass, as above. |
| 1.4.4, 1.4.10 Resize and reflow | Pass in practice. The sign is liquid: all sizes scale with the display and it has no fixed pixel sizes. Checked at seven display sizes with nothing cut off. |
| 1.4.5 Images of text | Partly. Some LibCal images contain words (a badge name, a poster). The same information is in the title. |
| 2.2.2 Pause, stop, hide | **Does not pass by itself.** The featured event changes automatically and the sign has no control to pause it. See below. |
| 2.3.1 Flashing | Pass. Nothing flashes. The sweep on the selected row runs once per change and lasts under a second. |
| 3.1.1 Language | Pass. `lang="en-CA"`. |
| Keyboard, focus, forms, target size | Not applicable: the sign has no interactive elements. |

### The one real issue: content that moves by itself

WCAG 2.2.2 expects a way to pause content that updates automatically. A sign has no input, so it cannot offer one. What reduces the impact:

- **The list does not move.** The next four events, with date, time, place and seats left, are on screen the whole time. Only the detail panel changes.
- **A phone pauses it.** Joining from a phone and picking an event holds it on screen until the phone goes quiet for `IDLE_SECONDS`.
- **The pace is a setting.** `CAROUSEL_SECONDS` controls how long each event stays.

**Recommendation:** keep `CAROUSEL_SECONDS` between 20 and 30. The featured panel holds about 60 words plus a QR code to scan; the original 12 seconds was tight for a slow reader or anyone getting a phone out. The default was raised to 20 on December 3, 2026.

## Beyond WCAG: things a sign has to get right

- **Reading distance.** The smallest text is 22 to 26 design pixels of 1080 across. Whether that is readable depends on the display size and where people stand; test it on the real display.
- **QR code height.** The featured code sits mid-screen and the phone code at the bottom, which suits seated and standing users, provided the display is not mounted high.
- **People who cannot see the screen.** A visual sign cannot serve them. The phone page is the equivalent: it lists the same events as real text and links, scores 100 in Lighthouse and has no Sa11y errors, and its "On the screen" panel announces changes, and after joining focus moves to a heading that says "You are connected", so a screen reader user hears it and Tab continues from the filters. The LibCal calendar itself is the other route.
- **Shortened text.** Long titles, presenter lines and descriptions are cut with an ellipsis so the layout never overflows. Nothing essential is lost (date and time are never shortened, and current LibCal addresses fit their bar in full), and the full text is on the event page.
- **Motion.** The animations are short and small. They stop for anyone with reduced motion set, though a sign's viewers cannot set that; keep them modest.

## Phone page

Lighthouse 100, Sa11y clean. Reviewed by hand: one h1, labelled code field, buttons with visible text, filter buttons expose their pressed state, the featured panel is a polite live region, and sign-up links open LibCal. The filter buttons are about 40 px tall, above the AA minimum of 24 px and just under the 44 px AAA target.

**Re-check, December 3, 2026.** The optional usage statistics change the phone page's small print when they are on, and add a script with no visible content. Sa11y was run again on `/join` with usage statistics on and off: 0 errors and 0 warnings in both cases. Lighthouse was not re-run.

## Not tested

- With a screen reader on a real phone (VoiceOver, TalkBack).
- On the real display at viewing distance.
- With Replica Std; the evaluation ran with the Arial fallback.
