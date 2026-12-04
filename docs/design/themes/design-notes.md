# DME Workshops and Events: digital signs

There are three themes for the "Workshops and events" screen, plus one extra. All of them show the same events and the same copy.

- **Format:** 1080 × 1920 px, portrait. They are built for digital signage, not touchscreens, so nothing on screen is clickable. People act on them by scanning the QR codes.
- **Live canvas (all versions):** https://claude.ai/artifact/4wJQzq15Lp4jouWpMrjxXZ

## What's in the folder

| Folder | Theme |
|---|---|
| `1-puncher-card/` | **Puncher Card.** The DME brand system's Soft edition: cream background, white panels, yellow for the chosen item. |
| `2-library/` | **Library.** Based on the TMU Libraries poster: a grainy blue gradient, the TMU Libraries logo in a white header, and a light italic / bold headline. |
| `3-acid-rave/` | **Acid rave.** The experimental version: black background with acid green, hot pink, ultraviolet and cyan, new typefaces, and motion. |
| `extras/punch-card-remix/` | The first experimental version: a knitting punch-card theme with hang-tag QR codes. |
| `fonts/` | All the fonts the pages use. The pages load them from this folder, so they work offline. |

Each theme folder contains:

- `digital-sign.html`: a standalone page with all the CSS inline and no scripts. Open it in Chrome or a signage player at 1080 × 1920.
- `digital-sign.png`: a static render at full size.

Keep the folder structure as it is: the pages find their fonts at `../fonts/`.

## What every theme has

- **Featured event:**
  - A date block, the title and the AI Discernment badge, set above the details.
  - The details in this order: time, Online, seats left, presenters, then the description.
  - The event QR code with a bold black outline and a "Sign up" label.
- **Timing bar:** fills in time with the carousel. It runs on a 12-second placeholder; set it to your real time per slide.
  - *Puncher Card* and *Library*: `animation: kprog 12s`
  - *Acid rave*: `animation: zprog 12s`
  - *Remix*: `animation: kstitch 12s`
- **Event URL:** shown under the timing bar.
- **Coming up:** one row per event, each with its own date block. The featured event's row is highlighted.
- **Connecting line:** joins the featured event to its row in the list.
  - *Puncher Card* and *Library*: a plain line.
  - *Acid rave*: a neon bolt in the featured row's colour.
  - *Remix*: a sewing stitch.
- **Footer:** a QR code and the "Browse on your phone" instructions.
- **Credit:** "A DME Lab Project", centred at the bottom with the wayfinding mark.

## Accessibility (Acid rave)

- **Contrast:**
  - Every text element passes WCAG AA when measured against what's actually behind it.
  - The tightest pairs are black on hot pink (5.7:1) and white on violet (5.8:1).
  - Most text is between 10:1 and 18:1.
- **Text size:** nothing is smaller than about 22px.
- **Motion:**
  - Nothing flashes more than three times a second.
  - All animation stops if the player's operating system has its reduced-motion setting turned on.
  - WCAG 2.2.2 asks for a way to pause motion that runs longer than five seconds, which a screen without touch can't provide. If your review needs that, turn off the ticker, the spinning ring, the background drift and the starburst spin.

## Placeholders to swap before going live

- **Event content is static:** the date and time in the header, the featured event and the list.
- **Footer QR target:** `http://192.168.2.11:3200/join` is a local network address. Use a public URL if people will scan it from outside the lab network.
- **AI Discernment badge:** a stand-in graphic. Replace it with the real image, which is expected to have a white background.
- **TMU Libraries logo (Library theme):** rebuilt from a screenshot. Replace it with the official file from TMU's brand toolkit.
- **Long titles (Acid rave):** titles are kept to one line and cut off with "…". Let them wrap if real titles run long.

## Fonts and licences

- **Replica (Lineto) and Polaris Condensed** are licensed to TMU. Use them only under TMU's licence, and don't redistribute them outside it.
- **Inter, Bricolage Grotesque, Bungee, Bungee Shade, Rubik Mono One and Space Mono** are released under the SIL Open Font License. The licences are in `fonts/licenses/`.
