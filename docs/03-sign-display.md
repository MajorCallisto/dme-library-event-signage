# 03 - Sign Display

This document describes what the sign shows and how it behaves: the layout, the featured card, the list, the connector between them, animation, the carousel, the footer, what happens when something fails, themes, branding and accessibility. The code is in `src/components/Screen.tsx`, `src/components/touch.tsx`, `src/components/Qr.tsx`, `src/components/CalendarScreen.tsx` and `src/app/globals.css`, with the settings in `src/lib/settings.ts` and the shared theme in `packages/prototype-theme/`.

Colours, type and corners are described here as they are in the default theme, `tmu-libraries`. The other themes change them as set out in [Themes](#themes).

For where the events come from, see [02 - Events Data](02-events-data.md). For how a phone changes what is shown, see [04 - Phone Control](04-phone-control.md).

## What is on the sign

From top to bottom on a portrait display:

1. **Header.** The TMU Libraries lock-up on the left. The date and time, in Toronto time, on the right.
2. **Title bar.** The heading "Workshops and events" and, while a phone has applied a filter, a box naming it: "In person" or "Online". When all events are shown there is no box. The bar has a fixed height, so it does not change when the box comes and goes.
3. **Featured card.** One event in detail, with its QR code and sign-up address.
4. **Coming up.** A list of four events.
5. **Footer.** A QR code and instructions for browsing on a phone, with a status line while phones are connected, or, when phone browsing is not offered, a QR code for the Library's public events calendar.

By default the sign takes no input: nothing on it can be clicked, focused or typed into. On a touchscreen display, `TOUCH=1` lets a learner tap a row or the "Sign up" tile; see [Touch](#touch).

## Liquid layout and the design pixel

The sign fills whatever display it is on. Every size on it, including type, spacing and rules, is expressed in one unit called a design pixel, held in the CSS variable `--u`.

| Shape (width divided by height) | One design pixel is | Reference size |
| --- | --- | --- |
| Portrait, below 0.75 | The smaller of 1/1080 of the width and 1/1920 of the height | 1080 x 1920 |
| Near square, 0.75 to 1.15 | The smaller of 1/1440 of the width and 1/1720 of the height | 1440 x 1720 |
| Near square landscape, 1.15 to 1.4 | The smaller of 1/1600 of the width and 1/1080 of the height | 1600 x 1080 |
| Landscape, 1.4 and over | The smaller of 1/1920 of the width and 1/1080 of the height | 1920 x 1080 |

`acid-rave` keeps the portrait reference below 0.9 and uses the 1600 x 1080 one from 0.9 to 1.4 (see [Portrait, landscape and near-square screens](#portrait-landscape-and-near-square-screens)).

Inside the sign, Tailwind's spacing scale is set to this unit, so a class such as `h-190` means 190 design pixels. Type and rule widths use project utilities defined in `globals.css`: `fs-*` for font size, `bd-*` for a border on all four sides and `bd-t-*`, `bd-r-*`, `bd-b-*` and `bd-l-*` for a border on one side.

The result is that a 4K portrait panel shows the same picture as a 1080 x 1920 panel, only sharper. A panel with different proportions is still filled edge to edge, because the list rows share whatever height is left over.

The smoke test checks seven sizes: 1080 x 1920, 2160 x 3840, 768 x 1366, 1200 x 1920, 1080 x 2340, 1920 x 1080 and 1280 x 800. See [05 - Deployment and Operations](05-deployment-and-operations.md#testing-and-quality-gates).

## Portrait, landscape and near-square screens

Portrait is the primary layout. The featured card sits above the list, both at full width.

On a landscape display the same parts are arranged in a grid of two equal columns, 96 design pixels apart: the featured card on the left and the list on the right. The header, footer and footer QR code are shorter, and the main heading is smaller.

Screens close to square get two in-between arrangements, so that the featured event uses the room it has rather than staying narrow or leaving large empty areas:

| Shape (width divided by height) | Example | Arrangement |
| --- | --- | --- |
| Below 0.75 | 1080 x 1920 (9:16) | Portrait, as above |
| 0.75 to 1.15 | 1080 x 1440 (3:4), 1200 x 1200 (1:1) | Stacked, with the landscape layout's shorter header, heading and footer. The featured card runs the full width: the title has a wider measure, so it takes fewer lines; the facts and the description sit side by side, the description running to six lines; the QR code stays beside them; the event image is larger. The list fills the rest of the height below |
| 1.15 to 1.4 | 1280 x 1024 (5:4), 1440 x 1080 (4:3) | Side by side, measured against a 1600 x 1080 reference rather than 1920 x 1080, so everything is about a fifth larger. The featured card keeps its landscape width (860 design pixels) and the list takes a narrower column beside it |
| 1.4 and over | 1920 x 1080 (16:9), 1920 x 1200 (16:10) | Landscape, as above |

`acid-rave`'s featured area is a fixed poster, 1080 by 890 design pixels, which needs height, so its bands differ: portrait below 0.9, and from 0.9 to 1.4 its landscape arrangement measured against 1600 x 1080, with the featured area centred in its column and the rows, which are taller there, letting their titles run to two lines.

The arrangement follows the display's shape alone. There is no setting. The standard portrait and landscape screens (9:16, 16:9 and 16:10) are unchanged. The smoke test checks every theme at 1:1 and 4:3 as well as in portrait and landscape.

## The featured card

The card has a black frame with a thick TMU Blue left edge and three parts of fixed height, so the list below never moves when the event changes.

| Part | Content |
| --- | --- |
| Top | A gold date block (see below), the title and the event's image from LibCal when it has one. The title is set large in capitals (62 design pixels, bold, leading of 1 and normal letter spacing) on up to three balanced lines, or two when the event is in progress and the "Happening now" badge sits below it |
| Middle | Time range (bold), place (always "Online" for an online event) and seats text, in capitals at 40 design pixels (35 in landscape, where the text column is narrower); the presenter ("With ...") at 30; up to two lines of description at 26; and a large QR code labelled "Sign up" or "Details" |
| Bottom | A gold bar with the sign-up address in plain text, without the `https://` prefix |

Notes:

- The QR code and the printed address both lead to the event's LibCal page. The label reads "Sign up" when registration is enabled and "Details" when it is not.
- QR codes are black on white SVG with a quiet zone and medium error correction. They are written as ordinary page markup, so they are already in the HTML the server sends and appear before any script has run.
- Capitals are used for legibility at a distance, on the title and the time, place and seats lines only. The presenter and description stay in sentence case, which reads better as running text. Capitals are switched on and off in one place, the `FEATURED_CAPS` constant in `src/components/Screen.tsx`; with it off the title returns to tight letter spacing and a leading of 1.02.
- Capitals are wider than sentence case, so a long title shows fewer words before its ellipsis, most of all beside an event image and in landscape. A single word wider than the title column breaks inside the word rather than being cut off at the side.
- Long titles, places, seats text, presenter lines and descriptions are shortened with an ellipsis. The widest seats text ("Drop in, no sign-up needed") fits in full in both orientations. The date and time are never shortened. The address bar is a single line and would be cut off if an address were wider than the card. LibCal event addresses in the sample data are short enough to fit.
- Times are written in the form "3 p.m. to 4:30 p.m.".
- The date block is a gold square, 200 design pixels on the card and 112 in the list. A small line names the short weekday and month with a middle dot between them ("Thu · Dec") and the day number sits large below it, in bold tabular figures, at 140 and 76 design pixels. The visible parts are hidden from screen readers, which hear the full date instead ("Thursday, December 3").
- If there are no events to show, the card is replaced by "No upcoming events to show. Check back soon."

## The list

"Coming up" always has four equal rows. If fewer than four events are available, the remaining slots stay empty so that the rows do not stretch. The last row ends 28 design pixels above the footer (20 on a landscape display), space taken from the rows, so the selected row's band and the connector never touch the footer; a two-line title and its line below still fit every row.

Each row shows a gold date block, the title on up to two lines and one line with the start time, the place (or "Online") and the seats text. Rows carry no QR code or address: the featured card is where people sign up.

The featured event is one of the four rows. Its row is marked in four ways: a pale band, a TMU Blue left edge, the word "Featured" in a blue tag and the connector line. Which events appear in the list is set out in [02 - Events Data](02-events-data.md#the-next-four-from-now-rule): the next four that have not ended.

**Happening now.** An event that has started and not yet ended stays in the list. Its row shows a "Happening now" badge at the start of the line under the title, after the "Featured" tag when both apply: bold black text on TMU Gold, led by a small TMU Blue dot that pings (Tailwind's `animate-ping`) while the text stays still. With reduced motion (`MOTION=reduced` or `off`, or the device setting) the dot does not ping. When the featured event is in progress, the same badge sits under its title on the card, and the title is then held to two lines to make room. The sign checks this every minute by the synced clock, so the badge appears when an event starts and the event leaves the list when it ends, without a reload. The "Sign up" or "Details" label is unchanged.

## The connector line and band

A TMU Blue line, 12 design pixels thick, joins the middle of the featured card to the middle of the selected row, so the eye can follow from one to the other.

- In portrait, the line leaves the card's left edge, runs down the left margin and turns in to the row.
- In landscape, it leaves the card's right edge and runs through the gap between the two columns.

Behind the selected row sits a pale blue band. When the selection changes, the band moves in two beats: it stretches to cover both the old row and the new one, then, after 260 milliseconds, lets go of the old row. A light sweep then crosses the band once.

The positions are measured from the live layout, and measured again whenever the display size changes or the fonts finish loading, so the line stays joined at any size.

## Animation and motion

| Motion | Duration |
| --- | --- |
| A new featured event fades and rises in | 500 ms |
| Its QR code scales in | 600 ms |
| The "Featured" tag slides in | 400 ms, after a 250 ms delay |
| The sweep across the band | 900 ms, after a 200 ms delay |
| The band and line moving to a new row | 300 ms and 500 ms |
| The countdown bar along the bottom of the card (along the top of the address in the other themes) | The length of the carousel setting |

Nothing flashes or loops, apart from the countdown bar restarting with each event and the dot of the "Happening now" badge.

People looking at a public sign cannot set a reduced-motion preference themselves, which is why the motion is kept short and small. The `MOTION` setting lets whoever runs the sign choose the level, and the device's own reduced-motion setting is honoured too. The server writes the level onto the page (`<html data-motion>`), so a restart, not a new build, changes it, and a sign that is already showing follows within one check of the control route.

| Level | What moves |
| --- | --- |
| `full` (default) | Everything in the table above. If the device asks for reduced motion, the sign behaves as `reduced` |
| `reduced` | Nothing slides, scales, sweeps or glides. A new featured event and its QR code fade in over 200 ms, the one transition kept because it shows that the event has changed. The "Featured" tag appears at once, the band and the line jump to the new row, the sweep is not shown, the countdown bar stays still at full length and the "Happening now" dot does not ping |
| `off` | No animation or transition at all, not even the fade. A rule in the shared theme stops anything a component did not mark itself |

The `acid-rave` theme adds its own continuous motion, under stricter rules; see [Themes](#themes).

**First load.** The sign is held behind a cover in its ground colour until it is drawn as it will stay: the theme's fonts loaded, the featured title fitted to them, the theme's animated background in place and the clock known. Then the cover fades away over 300 ms, so the screen never shows a fallback typeface swapping to the real one or text jumping as it is refitted. After 1.5 seconds the sign shows whatever it has, so a slow font never keeps it blank. While the cover is up, a loading mark sits in the middle: the DME wayfinding mark with a gap in its ring, turning, in the theme's colours (TMU Blue round gold on light grounds, white round gold in `library`, lime round pink in `acid-rave`). It is drawn in the page's HTML, without script or web fonts, appears only after 150 ms so a fast load never flashes it, and is announced to screen readers as "Loading". With `MOTION=reduced` it pulses slowly instead of turning, and with `MOTION=off` it stands still and the cover simply disappears. On the phone page the same mark turns beside "Connecting" while a phone joins. The fonts themselves still load with `font-display: swap`, so the phone page shows its text at once in a fallback face rather than waiting.

In code, every moving element carries a `motion-calm:` class (the theme's variant for `reduced`, `off` or the device setting), in place of Tailwind's `motion-reduce:`, which follows the device setting only.

## Carousel

While no phone is driving the sign, the featured event advances by itself through the rows of the list, returning to the first after the last. A black bar along the bottom edge of the card fills over the same period, showing how long remains.

A phone that has joined but not yet picked anything does not stop the carousel. Once a phone picks an event or a filter, the carousel pauses and the countdown bar is hidden. The sign takes over again when the phones have been quiet for `IDLE_SECONDS` or the last one has left, and any filter is cleared, so all events show again and the filter box disappears. See [04 - Phone Control](04-phone-control.md#presence-and-idle-rules).

| Setting | Default | Accepted range | Effect |
| --- | --- | --- | --- |
| `CAROUSEL_SECONDS` | 20 | 4 to 120 | How long each event is featured |
| `IDLE_SECONDS` | 30 | 5 to 600 | Quiet time from the phones before the sign takes over again |
| `POLL_IDLE_SECONDS` | 3 | 1 to 60 | How often the sign checks for phones while none is connected |

A value outside its range, or one that is not a number, is ignored and the default is used. The accessibility audit recommends keeping `CAROUSEL_SECONDS` between 20 and 30.

## Touch

The sign can be shown on a touchscreen. `TOUCH=1` turns touch on; it is off by default, because the displays planned so far take no input. With it off, the sign is exactly as described in the rest of this document: screenshots of the default theme before and after touch was added, in portrait at 1080 x 1920 and in landscape at 1920 x 1080, are identical pixel for pixel. The reasons and the options considered are in [Touch on the sign and direct sign-up](decisions/2026-12-04-touch-and-direct-sign-up.md).

**Tapping a row** features that event, by the same path as a pick from a phone: the sign features it at once and pauses its carousel, and tells the control route, so every connected phone shows it in "On the screen now". The sign takes over again after `IDLE_SECONDS` with no further tap or phone change. Each row carries a clear button over its whole area, so nothing about a row's look changes; the band and the connector moving to the tapped row are the response. Rows are at least 96 design pixels high, 96 CSS pixels on a 1080 x 1920 display, well over the 44 a finger needs. There is no hover effect, and text selection, the long-press menu and double-tap zoom are switched off on the sign. The buttons are labelled for screen readers ("Show ... on the screen") and show a focus ring only for keyboard focus.

**Tapping "Sign up"** (or "Details") under the featured QR code opens a sheet over the sign: "Sign up on your phone", the event's title, a large QR code that opens the event's registration on LibCal, a line explaining that signing up asks for a name and TMU email and so happens on the learner's own phone, the short address and "Done". The sheet closes on "Done", on a tap outside it or on Escape, and by itself after a minute with no touch. Opening it also holds the event on the sign, like a tap on its row. The sign never opens LibCal itself: registration asks for personal details, which should not be typed on a shared public screen, and LibCal does not allow its pages to be shown inside another site's page.

Touch works in every theme and every display shape; `acid-rave`'s tilted rows and its featured area take the same buttons. The smoke test taps the middle of every row and of the "Sign up" tile in each theme at four display shapes. Touch has not been tested on real touchscreen hardware.

| Setting | Default | Effect |
| --- | --- | --- |
| `TOUCH` | Off | `1` on a touchscreen display: rows and the "Sign up" tile can be tapped. Read when the page is requested; a sign already showing follows a restart within a few seconds |

## The footer

The footer is TMU Blue with white type. It always holds one QR code and shows one of two things.

**Phone browsing.** A QR code that opens the phone page with the join code filled in, the heading "Browse on your phone", the address to type, the join code on a gold background. While phones are connected, a status line below them reads "1 person is browsing now" or "3 people are browsing now". When nobody is connected the line is empty, because the heading already invites learners to browse; its space is kept, so the footer does not shift when the first phone joins or the last one leaves.

**The events calendar.** A QR code for the Library's public events calendar, the heading "See all workshops and events" and the calendar's address as text. The footer shows this instead of phone browsing in two cases:

- The address phones would be sent to is a local one, such as `localhost` or `127.0.0.1`, which only works on the device that shows the sign.
- Phone control is not answering: two requests in a row to the control route have failed, or no store is available for it. When it answers again, the footer returns to phone browsing by itself.

Either way the footer stays useful to a learner and says nothing about why phone browsing is not offered. The QR codes on the featured card are not affected.

**Credit line.** In every state, a fine-print credit, "A DME Lab Project", runs on its own line at the very bottom of the footer, centred on the screen. The DME wayfinding mark leads the text: the lab's ring mark in its recommended colours, a TMU Blue disc inside a TMU Gold ring, drawn as inline SVG a little taller than the text. On the blue footer the disc takes the background colour, so the mark reads as a gold ring (6.2:1 against TMU Blue). It is decorative and hidden from screen readers. The text is 18 design pixels, regular weight, in white at 85% opacity (about 6.5:1 against TMU Blue). It has 20 design pixels of space above it and 22 below it (12 and 14 on a landscape display). The row above it, with the QR code and the text, keeps the QR code's height, so the credit never crowds or moves them. The error poster's footer carries the same line; the phone page does not. The text is defined once, as `LAB_CREDIT` in `src/lib/brand.ts`, and drawn by `src/components/Credit.tsx`.

**Where the addresses come from.** The phone address comes from the `PUBLIC_URL` setting, which the server reads each time the sign is loaded, so a change needs a restart but not a new build. `NEXT_PUBLIC_PUBLIC_URL`, the older name for the same setting, is still read when `PUBLIC_URL` is not set. When neither is set, the sign uses the address it was itself loaded from. To turn phone browsing on for a sign that shows the calendar, set `PUBLIC_URL`: to the public address on a hosted deployment, or to the device's network address on a local device.

The calendar address comes from the `CALENDAR_URL` setting, also read when the sign is loaded. When it is not set, it is LibCal's public events calendar page on the site named by `LIBCAL_BASE`: by default `https://calendar.library.torontomu.ca/calendar/events`, the public "TMU Libraries Workshops" calendar. The calendar ids in `LIBCAL_CALENDAR_IDS` do not affect it.

The sign does not say when it is showing the saved sample events. The sample is used only while LibCal cannot be reached, and the sign treats that like any other failure: quietly.

## When something fails

Nobody stands at the sign, and a failure is no concern of the people walking past, so the sign never announces one.

- If the sign fails while drawing, it is replaced by a calm poster in the same style: the TMU Libraries lock-up, the heading "Workshops and events", the line "Browse all upcoming workshops and events and sign up", a large QR code for the events calendar with its address on a gold bar beneath, and a TMU Blue footer that reads "Scan the code with your phone's camera", with the credit line centred below it. There is no countdown and no button.
- The phone page shows the same heading and line with one large link, "See all workshops and events", to the calendar, because a phone cannot scan its own screen.
- Both check every 30 seconds whether the server answers and reload only when it does (see [Staying current](#staying-current)).
- The poster uses the calendar address the server placed on the page. If the page shell itself fails, that address is not available and the poster uses the default calendar address built into the application.

## Staying current

The sign keeps itself up to date without anyone touching it.

- **Events.** The sign asks this application for the events list again every `EVENTS_REFRESH_SECONDS`. The server fetches the list from LibCal at most that often and remembers it in between; after a failed fetch it tries LibCal again after 30 seconds. See [02 - Events Data](02-events-data.md).
- **New builds.** The control route reports which build of the application answered. The sign remembers the first value it receives after loading and reloads itself when a later answer is different, which happens only after a new build is deployed. Restarting the same build does not cause a reload. Reloads are limited to one every five minutes, in case several servers behind one address report different builds.
- **Reloading safely.** Before any reload, whether for a new build or from the error page, the sign first asks the server for the page, with an eight-second time limit. If there is no answer, it stays on what it is showing and asks again 30 seconds later, so a server or network that is down never leaves the display on the browser's own error page.
- **Requests.** Every request the sign makes has a time limit of eight seconds, built in a way that also works on older display players whose browsers lack the newer timeout feature.

| Setting | Default | Accepted range | Effect |
| --- | --- | --- | --- |
| `EVENTS_REFRESH_SECONDS` | 300 | 30 to 3600 | How often the events list is fetched again, by the server from LibCal and by the sign and the phone page from the server |
| `PUBLIC_URL` | None | An `http` or `https` address | The address the footer QR code and instructions point to. `NEXT_PUBLIC_PUBLIC_URL` is the older name |
| `CALENDAR_URL` | `LIBCAL_BASE` followed by `/calendar/events` | An `http` or `https` address | The events calendar the footer and the error page point to when phone browsing is not offered |

A value outside its range, or one that is not a valid address, is ignored and the default is used.

## Themes

The sign can be shown in one of four looks, chosen with the `THEME` setting. Each theme is a set of role tokens (surface, ink, rule, date block, footer and so on) defined in the shared theme package, `packages/prototype-theme/theme.css`, plus structural changes made with one Tailwind variant per theme (`puncher:`, `library:`, `acid:`, and `editorial:` for the two that share a stacked date block and a bracket connector). `acid-rave` goes further: its featured area and rows are components of their own (`src/components/acid/AcidSign.tsx`) and it has an animated background. The content and the behaviour (data, carousel, phone control, the list that never moves) are the same in every theme.

| Theme | `THEME` value | Look | Status |
| --- | --- | --- | --- |
| TMU Libraries | `tmu-libraries` (default) | White ground, black rules, blue and gold colour fields, square corners, Replica Bold, as described in the rest of this document | Follows the TMU brand toolkit |
| DME Puncher Card | `dme-puncher` | Cream ground with sky and lemon pools and faint rings, soft white panels with blue-tinted shadows and rounded corners, gold for the featured event, figures in Polaris Condensed, the DME Lab's name and wayfinding mark in the header | Needs brand approval before public display |
| Library poster | `library` | A white header with the TMU Libraries lock-up over a grainy blue gradient with pale highlights, white type, a two-part headline ("Workshops and" in a light italic, then "events" in bold), gold for the featured date | Needs brand approval before public display |
| Acid rave | `acid-rave` | Near-black ground with drifting violet, pink and cyan light, scanlines and grain; a scrolling lime ticker; a giant shaded day number, a turning date ring and the event's image as a tilted sticker; the title in lime; tilted lime, pink, cyan and violet rows; a glowing zigzag connector | Experimental. Needs brand approval and a flash analysis before any public display |

The designs these themes come from are in [`design/themes/`](design/themes/README.md). The decision is recorded in [Themes: shared role tokens chosen on the server](decisions/2026-12-03-themes.md).

**Brand approval.** Only `tmu-libraries` follows the university's brand toolkit as it stands. The other three introduce a unit graphic device (the DME wayfinding mark), rounded panels, gradient or animated grounds and, in `acid-rave`, colours and typefaces outside the TMU palette, which the toolkit discourages for units. They must not be shown on a public display until TMU's brand team (University Relations) has approved them. They are suitable for design review and for displays inside the lab. `acid-rave` also needs a flash analysis of a screen recording of the real display (for example with the Trace Center's Photosensitive Epilepsy Analysis Tool, PEAT) before any public display.

**Choosing a theme.** `THEME` is read when a page is requested, so a restart changes it, not a new build. The server writes the theme onto the page as `<html data-theme>`, with no script and no flash of another theme. An unknown value falls back to `tmu-libraries`, with one warning in the server log. A sign that is already showing switches in place within a few seconds of a restart with another theme: the control route reports the theme it is running with (see [07 - API Contracts](07-api-contracts.md#controlstate)) and the sign changes the attribute. Every theme's tokens are in the one stylesheet; the acid rave background is the one part loaded separately, when that theme is showing.

**Previewing a theme.** With `THEME_PREVIEW=1`, adding `?theme=<id>` to a page's address shows that page in another theme, for screenshots and design review: for example `/?theme=dme-puncher` or `/join?theme=library`. A previewed sign keeps its theme when it reloads for a new build, since the reload keeps the address, and does not follow `THEME`. Without `THEME_PREVIEW=1` the parameter is ignored, so a public address cannot restyle the sign. While `THEME_PREVIEW=1` is set (or in development), `?debug=fps` adds a small frame-rate readout in the corner, for testing an animated theme on a player such as a Raspberry Pi or a BrightSign.

**What each theme changes.**

| Part | `tmu-libraries` | `dme-puncher` | `library` | `acid-rave` |
| --- | --- | --- | --- | --- |
| Type | The sign's own large sizes; capitals for the featured title and facts | The mock-up's sizes, weights, tracking and line heights per part, in sentence case | The same, from its mock-up | Space Mono for text, Bricolage Grotesque for titles, Rubik Mono One for labels and the clock, Bungee for row days and Bungee Shade for the featured day |
| Background | White | Cream with a sky pool top right, a lemon pool bottom left and faint rings (static CSS) | Blue gradient with a pale highlight off the right edge, a second one lower right, a soft diagonal swathe and grain (static CSS and a small SVG noise tile); in landscape the highlight moves above the list and the swathe is left out | Drifting colour blobs, scanlines and grain, animated (see below) |
| Header | Lock-up and clock | DME ring mark, "DME Lab" and "Digital Media Experience · TMU Libraries"; the clock's figures in Polaris Condensed | Lock-up and clock on a white band, at the design's margins | A scrolling lime ticker above the DME Lab lock-up; the clock in lime |
| Headline | "Workshops and events" in bold | The same, at the design's size and tracking | "Workshops and" in a light italic with a short rule, then "events" in bold (one line in landscape) | In the ticker; the page heading is for screen readers only |
| Featured card | Black frame, blue left edge, gold date block and address bar | A rounded white panel with a soft shadow; the gold date block fills the top left corner, its bottom right corner rounded; the event image top right; the QR code and a black "Sign up" bar in one tile with a thick black frame; the countdown bar along the top of a pale sky address strip | No frame; thin white rules; the event image on a white tile; the QR code and "Sign up" in one square tile; the countdown bar along the faint rule above the address, which is in regular weight | No card: the giant tilted day, a turning date ring, the image as a tilted sticker, the facts and then the title in lime with pink and cyan offset copies, the description, the address and a glowing gradient countdown bar, all set straight on the background as in the design; the QR code on a turning starburst. The giant day and the starburst take the selected row's colour (see Rows and band) |
| Featured title | Up to three lines in capitals | The design's size (72 design pixels), on one line where it fits, vertically centred beside the date block; a longer title steps down in size to two or three lines | The same at 90 design pixels | The same at 132 design pixels, below the facts |
| Date blocks | Gold, "Thu · Dec" above the day | Gold for the featured event, pale sky for the others; weekday, day and month stacked, the day in Polaris Condensed | Gold for the featured event, translucent white with an outline for the others; stacked as in `dme-puncher` | In each row, the day in Bungee with the weekday and month stacked beside it |
| Rows and band | Hairlines between rows; a pale blue band with a blue left edge behind the selected row | Rounded white panels with shadows, 14 design pixels apart, titles on one line; the selected row turns pale gold | No hairlines and no band; titles on up to two lines; the gold date block and the connector mark the selected row, and its "Featured" tag is said to screen readers only | Coloured bands 96 design pixels high, tilted two degrees, alternately, running 20 design pixels past the right edge in portrait, lime, pink, cyan and violet in turn by place in the list. The selected row keeps its colour; as in the design it has no border but a ring and a glow in its own colour, and the others have a black border. The giant day, the starburst behind the QR code and the connector take the selected row's colour, from one setting on the sign (`--acid-accent`); the connector crossfades to a new colour over 300 ms. "Featured" for screen readers only |
| Meta line | "3 p.m. · Online · 19 seats left" | The same with lighter, blue, more widely spaced "·" | The same with wider spacing | "3 p.m. / Online / 19 seats left" in bold |
| Connector | Square-cornered blue line, 12 design pixels thick, from the middle of the card | A bracket with rounded elbows from the middle of the date block, 5 design pixels thick, in blue at 45% | The same bracket in white at 70% | A zigzag in the selected row's colour, 8 design pixels thick with a two-step glow, from the left edge partway down the giant day (where the design starts it) to the selected row; its corners flick over to the other side and back with a short rest between; in portrait a short arm runs into the date at the top, like the arm into the row at the bottom |
| Tags and badges | Blue "Featured" tag; gold "Happening now" badge | Pills: pale sky "Featured", gold "Happening now" | Gold "Happening now" | Black "Happening now" with lime text |
| Filter label | Black box | A white pill with a shadow | A white outline on the ground colour | A lime outline beside "Coming up" |
| Footer | TMU Blue band, white text, gold join code | No band: the QR code in a rounded black frame with a white margin and the text on a rounded panel; the address in TMU Blue; the code on a pale sky pill | No band: the QR code in a black frame with a white margin; white text; the code in bold white | The QR code in a tilted pink frame with a glow; the heading in lime, the address in cyan, the code on lime |
| Credit mark | Version 1 (gold ring, blue disc) | Version 9 (blue ring, gold disc), for a light ground | Version 1 | Lime ring, pink disc, as in its design |

**States the mock-ups do not show** are designed to match each theme: the "Happening now" badge (gold in the first three themes, a pill in `dme-puncher`, black and lime in `acid-rave`), the filter label, the calendar footer shown when phone browsing is not offered or phone control is not answering (the same footer shape with the calendar text), the error poster (the theme's ground, header, headline and footer around the large QR code, its address on a gold or lime strip) and landscape (two columns; `acid-rave` shows its featured area at 78% in the left column).

**Motion in `acid-rave`.** The motion follows the design's own values. The background (`src/components/backdrops/AcidBackdrop.tsx`) is the design's three blurred blobs drifting there and back over 18, 22 and 26 seconds, under static scanlines and the design's grain (fractal noise overlaid at 35%, from a small SVG tile, `public/themes/acid-grain.svg`). Each blob is drawn once with the same blur as the design and then only moved by the graphics compositor, so the blur is never worked out again while it drifts; there is no canvas and no WebGL. The ticker scrolls once every 28 seconds, the date ring turns once in 22 seconds and the starburst once in 40, and the connector's glow eases between full and 70% every three seconds. The connector's zigzag flicks over to its mirror image and back, resting about 0.7 seconds on each side, with both ends fixed. The featured title's colour split jumps as in the design: once every five seconds the pink and cyan copies jump twice, 150 ms apart, and return 450 ms later, while the title shifts four design pixels. In headless Chrome on a development machine the sign ran at 60 frames a second before these changes; it should be measured again on the player (`?debug=fps`).

The background is loaded with `next/dynamic` only while its theme is showing (`src/components/backdrops/ThemeBackdrop.tsx`), so its code never reaches a sign in another theme; until it loads, a static version of the same ground shows. The mechanism takes one component per theme, so `dme-puncher` and `library` can gain animated backgrounds later; for now they keep their static ones.

**Seizure safety (WCAG 2.3.1).** Nothing in `acid-rave` strobes or flashes: no element changes luminance more than three times in any second, there is no full-screen colour cycling, large areas change colour only by drifting over 18 seconds or more, there is no saturated red flashing, the title's colour split is one 600 ms burst of three small changes every five seconds, and the connector's fold is movement only, with no change of brightness. A flash analysis of a recording of the real display is still required before any public display (see Brand approval above).

| `MOTION` | `acid-rave` |
| --- | --- |
| `full` | Everything above |
| `reduced`, or the device's reduced-motion setting | The background drifts a little over two minutes and the connector's zigzag flicks over slowly, resting about five seconds on each side; the ticker, the ring, the starburst, the glow and the title stand still |
| `off` | Nothing moves (the smoke test checks that no animation is running) |

**Where the sign differs from the mock-ups.** The themes keep the sign's shared behaviour, so some details of the mock-ups are not reproduced:

- The mock-ups' "AI Discernment" badge is a placeholder. The event's own image from LibCal takes its place, in the same position and size, when the event has one; otherwise the space is left to the title. The library mock-up's lock-up is a stand-in; the sign uses the official file.
- The mock-ups' "Pick an event from your phone and it shows here" is replaced by the sign's own status line ("2 people are browsing now"), shown only while phones are connected. In portrait the join code starts the footer's second line, so it is never left alone on a line. `acid-rave` follows its design here: the line says "Pick an event from your phone and it shows here" until a phone is browsing, and the footer's text runs on as in the design, with "and enter" kept beside the code.
- A title longer than the mock-up's steps down in size until it fits two or three lines, rather than running off the edge or being cut short.
- Rows keep four equal heights so the list never moves. In `library` the mock-up's rows are as tall as their content, so its gaps differ slightly.
- `library`: the pale highlights are where the mock-up has them in portrait, behind no text; landscape moves them. Text contrast was measured against the rendered pixels behind each line (see Contrast).
- `acid-rave` treats its mock-up as the specification: every position, size, typeface, weight, tracking, line height, colour, shadow and animation is the design's (checked element by element against the design at 1080 x 1920). What remains different comes from real data or later requests: a two-digit day is set at 400 design pixels rather than 520 so that it stays clear of the date ring; the facts have a thin outline in the ground colour that shows only where the day is behind them (see Contrast); the connector's corners are evenly spaced rather than hand-placed; the zigzag's movement is new; and the giant day, the starburst and the connector take the selected row's colour, where the design has them pink, pink and lime, and the selected row keeps its own colour rather than turning lime.
- Landscape layouts are the sign's own; the mock-ups are portrait only.

**The phone page** is a phone-sized sibling of the sign in each theme: the same role tokens, fonts and structure at a phone's scale, over a still version of the theme's ground. See [04 - Phone Control](04-phone-control.md#the-phone-page-in-each-theme).

**Contrast.** Every text colour in every theme is checked against WCAG 2.2 AA (4.5:1 for body text, 3:1 for large text) by `pnpm contrast` and by the smoke test, over the part of any background that is hardest for it (`--color-backdrop-worst`, and `--color-backdrop-footer` for the footer). For `library` that colour was sampled from the rendered sign: every line of text was measured against the pixels behind it, with the grain averaged and the brightest 5% counted as the worst case. `acid-rave` was measured the same way, at 14 moments across its slowest blob cycle, because its text sits straight on the moving background: every line passes, the lowest being the event address in bold cyan at 5.7:1 (it needs 3:1). The one exception is the giant day, which reaches under the featured time and place (a little for one digit, more for two). It takes the selected row's colour, and in lime or cyan behind white or lime text there would be almost no contrast (pink would leave 3.0:1 and 3.5:1), so the facts have a thin outline in the ground colour under the letters, which shows only where the day is behind them. Measured at the letters' edges with each of the four colours behind them, the facts reach 7.6:1 or more (the place line over cyan is the lowest) and the other featured lines are unchanged. The ink on each row colour is 17.1:1 on lime, 5.7:1 on pink, 14.1:1 on cyan and 5.8:1 (white) on violet. Lowest ratios from `pnpm contrast` when last run: `tmu-libraries` 6.5:1 (the credit line), `dme-puncher` 6.2:1 (grey secondary text over the sky pool), `library` 4.7:1 (white on the pale date blocks) and `acid-rave` 4.2:1 (the bold cyan event address over the brightest mix of the pink and violet blobs, which as large text needs 3:1). QR codes are black on white in every theme.

## Branding

**Logo.** The header uses the TMU Libraries lock-up as a PNG file (`public/brand/tmu-libraries.png`), the same file the Library website uses, in full colour on white with clear space around it. A vector version has not been supplied and would be preferable for large displays.

**Colours.** Defined once, in the shared theme (`packages/prototype-theme/theme.css`). Components use role tokens only (`bg-footer`, `bg-date`, `border-connector` and so on), never these values directly; the table shows what the roles map to in `tmu-libraries`.

| Name | Value | Used for |
| --- | --- | --- |
| TMU Blue | `#004c9b` | Footer, connector line, card and row edges, "Featured" tag |
| TMU Gold | `#ffdc00` | Date blocks, address bar, join code |
| Sky | `#5bc2f4` | The band behind the selected row, at reduced opacity |
| Light grey | `#d9d9d9` | Rules between rows and the image frame |

Type is only ever black or white. Navy (`#002d72`) and grey (`#999999`) are defined but not used on the sign today.

**Typeface.** The font stack is Replica Std, then Arial, then Helvetica. Replica is a licensed typeface and its files are not part of the project. For development, `pnpm fonts` copies Replica Bold and Regular from the shared TMU fonts folder (outside this project, set with `FONTS_DIR`) into `public/fonts`; the sign uses only those two weights. Without them it renders in Arial, the brand's named fallback.

The other themes add more fonts, copied by the same command. Polaris Condensed Heavy (licensed to TMU, from the shared folder) sets the day numbers and, in `dme-puncher`, the clock; its fallbacks are Barlow Condensed and Arial Narrow. Inter (SIL Open Font License) is the second name in their text stacks and sets the library theme's light italic; it is copied from the theme designs' fonts folder (`THEME_FONTS_DIR`) with its licence text, `Inter-OFL.txt`. `acid-rave` uses Space Mono, Bricolage Grotesque, Rubik Mono One, Bungee and Bungee Shade, all under the SIL Open Font License, copied from the theme designs' fonts folder with their licence texts. The shared folder names the Replica files `lineto-replica-bold` and `lineto-replica-regular`, and the copy renames them; `scripts/fonts.mjs` holds the list of names. Nothing is downloaded. Only the active theme's fonts are preloaded.

**Licence.** A web font licence for Replica, and for Polaris Condensed if a theme that uses it goes into production, must be purchased before any production use. TMU's brand team arranges font purchases (tmubrand@torontomu.ca). The shared files identify themselves as Replica Pro by Lineto; confirm with the brand team that this is the cut the brand calls Replica Std.

Fonts are picked up at build time. If files named `ReplicaStd-Light`, `ReplicaStd-Regular`, `ReplicaStd-Bold`, `PolarisCondensed-Heavy`, `Inter-LightItalic`, `Inter-Regular` or `Inter-Bold` are present in `public/fonts` when the application is built, with the extension `.woff2`, `.woff`, `.otf` or `.ttf` (preferred in that order), the build generates the matching font rules (`packages/prototype-theme/fonts.mjs`). Any font without a file falls back to the next name in the theme's stack. No code change is needed, but a rebuild is.

The `public/fonts` folder is excluded from version control so that licensed files are not published. A deployment made from a repository would therefore not include them. How the licensed files reach the host is an open decision, listed in [05 - Deployment and Operations](05-deployment-and-operations.md#pre-launch-checklist).

The layout has not yet been reviewed against TMU signage standards with University Relations.

## Accessibility summary

The sign and the phone page were evaluated against WCAG 2.2 level AA on December 2, 2026. The full findings are in [the accessibility audit](audits/2026-12-02-accessibility.md). In brief:

- **Structure.** One main heading, headings for the featured title and "Coming up", row titles as third-level headings, a real list and the selected row marked with `aria-current`. The page language is `en-CA`.
- **Text alternatives.** The logo has alternative text. Every QR code has a label, and its address is also printed as text. Decorative shapes are hidden from assistive technology.
- **Colour.** All text is black or white on a brand colour in the default theme; the other themes are checked automatically for AA contrast (see [Themes](#themes)). Selection is never shown by colour alone.
- **Touch.** With `TOUCH=1`, rows and the "Sign up" tile are real buttons with labels, and the sign-up sheet is a modal dialog that takes focus and closes with Escape.
- **Known gap.** The featured event changes by itself and a sign cannot offer a pause control. To lessen this, the list stays still, a phone can hold an event on screen and the pace is a setting.
- **Equivalent route.** The phone page presents the same events as text, buttons and links for people who cannot read the screen.

Not yet tested: a screen reader on a real phone, the real display at viewing distance and the layout with Replica Std.
