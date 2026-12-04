# Theme designs for the sign

Design references for the sign's themes: static mock-ups of the "Workshops and events" screen at 1080 x 1920, portrait. They are the source for the `dme-puncher`, `library` and `acid-rave` themes in [03 - Sign Display](../../03-sign-display.md#themes). The decision to build themes this way is recorded in [Themes: shared role tokens chosen on the server](../../decisions/2026-12-03-themes.md).

**Credit.** Designs by the DME Lab, TMU Libraries (the project owner), first published with the multi-user information board prototype. The designers' notes link to a live canvas hosted as a Claude artifact, so the mock-ups were prepared with AI assistance (Claude, by Anthropic). The TMU Libraries lock-up in the library mock-up is a stand-in rebuilt from a screenshot, not official artwork; the sign itself uses the official file (see [Branding](../../03-sign-display.md#branding)).

| Folder or file | Theme | Used for | Status in the sign |
| --- | --- | --- | --- |
| [`1-puncher-card/`](1-puncher-card/digital-sign.png) | Puncher Card: the DME brand system's soft edition, with a cream ground, white panels and gold for the chosen item | `dme-puncher` | Built in phase 1 |
| [`2-library/`](2-library/digital-sign.png) | Library: based on the TMU Libraries poster, with a grainy blue gradient, a white header with the lock-up and a light italic and bold headline | `library` | Built in phase 1 |
| [`3-acid-rave/`](3-acid-rave/digital-sign.png) | Acid rave: the experimental version, with a black ground, acid green, hot pink, ultraviolet and cyan, new typefaces and motion | `acid-rave` | Built in phase 2 |
| [`design-notes.md`](design-notes.md) | The designers' own notes, copied as they were written | Placeholders, accessibility notes for acid rave, font licences | Reference |
| [`fonts/licenses/`](fonts/licenses/) | SIL Open Font License texts for Inter, Bricolage Grotesque, Bungee, Bungee Shade, Rubik Mono One and Space Mono | Licences for the open fonts the designs use | Reference |

Each theme folder holds `digital-sign.html`, a standalone page with all its CSS inline and no scripts, and `digital-sign.png`, a static render at full size.

## What is not copied

- **Font files.** The pages load their fonts from `../fonts/`, which is not copied here, so opened from this folder they render in fallback fonts; the PNG files show the intended type. The sign gets its fonts from `pnpm fonts` (see [Branding](../../03-sign-display.md#branding)).
- **The archive of all versions** and the extra "punch card remix" design, which no theme uses.

The originals stay with the multi-user information board prototype (`docs/themes/` in that project).

## Fonts and licences

- **Replica (Lineto) and Polaris Condensed** are licensed to TMU. They may be used only under TMU's licence and must not be redistributed outside it. A web font licence must be purchased before any production use.
- **Inter, Bricolage Grotesque, Bungee, Bungee Shade, Rubik Mono One and Space Mono** are released under the SIL Open Font License; the licence texts are in [`fonts/licenses/`](fonts/licenses/). The sign uses Inter in phase 1, and its licence text is copied into `public/fonts` beside it.

## How the sign differs from the mock-ups

The themes keep the sign's shared layout (the design pixel, four rows, fixed card heights) and change colours, type, corners, shadows and a few structural details. Where the sign differs from a mock-up, it is listed in [03 - Sign Display](../../03-sign-display.md#themes).
