# Aspect bands: layouts for screens near square

| | |
| --- | --- |
| **Status** | Accepted |
| **Authors** | DME Lab, TMU Libraries |
| **Supersedes** | None. Extends the portrait and landscape layouts described in [03 - Sign Display](../03-sign-display.md#portrait-landscape-and-near-square-screens) |
| **Implemented in** | `src/app/globals.css` (the `portrait:`, `landscape:`, `square:`, `squat:` and `acid-squat:` variants and the design pixel per band), `src/components/Screen.tsx` (`designUnit` and the card and list classes), `src/components/acid/AcidSign.tsx`, `packages/prototype-theme/theme.css` (the library background's switch point), `scripts/smoke.mjs` (checks at 1:1 and 4:3) |

## Context

The sign had two layouts, chosen by the display's orientation: stacked for portrait, measured against 1080 x 1920, and two columns for landscape, measured against 1920 x 1080. On a screen near square neither fitted well. A 1:1 or 3:4 screen got the portrait layout sized by its height, so the type was small and the featured card, though wide, was laid out for a narrow screen. A 4:3 or 5:4 screen got the landscape layout sized by its width, which left a band of unused height and kept the type small.

## Options

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| Keep two layouts | Orientation alone | Nothing to change | Near-square screens waste space, as above |
| A third layout for every shape | Separate components per shape | Full control | Three drawings of every part to keep in step, in four themes |
| Aspect bands over the two layouts (chosen) | Redefine `portrait:` and `landscape:` by aspect ratio, add `square:` and `squat:` variants for the differences, and a design canvas per band | One set of components; the in-between bands only state what differs; the standard shapes are untouched | Some class lists grow longer |

## Decision

Four bands of width divided by height: portrait below 0.75; stacked but wide from 0.75 to 1.15 (`square:`), with the landscape layout's shorter header, heading and footer and a featured card that spreads across the width; side by side from 1.15 to 1.4 (`squat:`), measured against a 1600 x 1080 canvas with an 860 design-pixel card column; and landscape from 1.4. The design pixel is worked out per band from that band's canvas, whichever of its width and height fits more tightly. `acid-rave`, whose featured area is a fixed poster that needs height, is stacked below 0.9 and side by side from 0.9, with its own `acid-squat:` band to 1.4.

## Consequences

- 9:16, 16:9 and 16:10 screens are unchanged. Screenshots of every theme at those shapes, before and after, differ by at most one level in a handful of pixels, the normal variation between two renders.
- On a 1:1 screen the type is about a tenth larger than before and the featured card uses the full width; on 4:3 and 5:4 screens it is about a fifth larger.
- Tailwind's `portrait:` and `landscape:` now mean these bands, not the orientation. Anything that should follow the true orientation needs a media query of its own.
- The smoke test checks every theme at 1:1 and 4:3 for overflow, clipping and the connector, as well as in portrait and landscape.
