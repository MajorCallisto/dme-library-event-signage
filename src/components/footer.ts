/**
 * Classes shared by the sign's footer and the error poster's footer, so the two stay the same shape in every
 * theme. In tmu-libraries the footer is a TMU Blue band and these add nothing visible; in the editorial themes
 * the QR code gets a black frame of its own (it no longer sits on a band), and in the puncher theme the text
 * sits on a rounded panel beside the code. In acid-rave the code sits in a tilted pink frame with a glow.
 * The QR tile's size and padding follow each design (a smaller code inside a white margin).
 */
export const FOOTER_QR = [
  "size-180 shrink-0 overflow-hidden rounded-qr landscape:size-112 editorial:bd-6 editorial:border-qr-frame",
  "puncher:portrait:size-210 puncher:portrait:p-19 puncher:landscape:p-8",
  "library:portrait:size-160 library:portrait:p-12 library:landscape:p-8",
  "acid:ml-8 acid:-rotate-4 acid:bd-6 acid:border-qr-frame acid:p-8 acid:shadow-[0_0_0_calc(var(--u)*8)_var(--color-tone-1),0_0_calc(var(--u)*30)_calc(var(--u)*8)_var(--color-tone-1)] acid:portrait:h-165 acid:portrait:w-160 acid:portrait:pb-13 acid:landscape:size-104 acid:landscape:p-6",
].join(" ");

export const FOOTER_PANEL =
  "rounded-row bg-panel shadow-panel puncher:flex puncher:flex-col puncher:justify-center puncher:self-stretch puncher:px-40 acid:bg-transparent";

/** Footer spacing per theme, from each design (the sign's own in landscape). */
export const FOOTER_THEMES = [
  "puncher:px-64 puncher:portrait:pb-16 puncher:portrait:pt-26 puncher:landscape:pt-12",
  "library:px-84 library:portrait:pb-16 library:portrait:pt-28 library:landscape:pt-12",
  // acid-rave portrait: the content row from 1660 to 1841 and the credit line 14 above the bottom, as in its design
  "acid:px-56 acid:portrait:pb-14 acid:portrait:pt-0 acid:landscape:pb-10 acid:landscape:pt-20",
].join(" ");
export const FOOTER_ROW_THEMES = "puncher:gap-14 puncher:portrait:h-210 library:gap-30 library:portrait:h-160 acid:gap-38 acid:portrait:h-181 acid:landscape:h-110";
export const FOOTER_TITLE_THEMES =
  "puncher:leading-[1.1] puncher:tracking-[-0.015em] puncher:portrait:fs-38 library:tracking-[-0.01em] library:portrait:fs-34 acid:font-heading acid:font-extrabold acid:leading-[0.92] acid:tracking-[-0.035em] acid:text-ink-hot acid:portrait:fs-52 acid:landscape:fs-42";
