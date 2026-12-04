/**
 * The TMU palette as plain values, for the places that cannot read a CSS variable: the browser theme colour
 * in a page's metadata, canvas drawing, generated images. theme.css holds the same values as tokens; the two
 * must match.
 */
export const PALETTE = {
  tmuBlue: "#004c9b",
  tmuGold: "#ffdc00",
  navy: "#002d72",
  sky: "#5bc2f4",
  skyBright: "#00a9ef",
  lemon: "#ffee00",
  cream: "#fffdf6",
  libraryBlue: "#2440c8",
  acidBlack: "#0a0a0a",
} as const;
