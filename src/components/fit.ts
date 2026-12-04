"use client";
import { useLayoutEffect, type RefObject } from "react";

/** The sizes a featured title may step down through, as fractions of the theme's full size. */
const FIT_STEPS = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52];

/**
 * Fit the featured title to its box, in themes that ask for it (--title-fit-n: 1 in the theme): the title is set at
 * the theme's full size, on one line where it fits, and steps down until nothing overflows the box (its max-height
 * or line clamp). The step is a CSS variable, --fit, which only those themes' classes read, so tmu-libraries (which
 * keeps its fixed size and three-line clamp) is untouched. Worked out again when the title, the theme, the fonts
 * or the display size change.
 */
export const useFitTitle = (ref: RefObject<HTMLElement | null>, key: string) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      if (getComputedStyle(el).getPropertyValue("--title-fit-n").trim() !== "1") {
        el.style.removeProperty("--fit");
        return;
      }
      // Counted in lines rather than by overflow: tightly set type (leading below 1) lets the glyphs poke out
      // of their lines, which would read as overflow when everything fits.
      const range = document.createRange();
      for (const step of FIT_STEPS) {
        el.style.setProperty("--fit", String(step));
        const css = getComputedStyle(el);
        const lh = Number.parseFloat(css.lineHeight) || Number.parseFloat(css.fontSize);
        const box = el.getBoundingClientRect();
        // on-screen sizes include any transform (acid-rave's landscape scales its featured area); CSS sizes do not
        const scale = el.offsetHeight ? box.height / el.offsetHeight : 1;
        range.selectNodeContents(el);
        // each fragment's middle, in line boxes from the top: the number of different ones is the number of lines
        const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.floor((r.top + r.height / 2 - box.top) / (lh * scale)))).size;
        const clamp = Number.parseInt(css.getPropertyValue("-webkit-line-clamp"), 10) || Infinity;
        if (lines <= clamp && lines * lh <= el.clientHeight + 1) return;
      }
    };
    fit();
    void document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [ref, key]);
};
