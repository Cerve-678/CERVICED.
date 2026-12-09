// src/features/providers/heroes/antonFit.ts
//
// Sizing a name in Anton (Arc's and Bento's condensed capitals) from the
// font's own measurements, measured from assets/fonts/Anton-Regular.ttf.
// A flat guess of 0.46 of the size a letter ran names with an M or a W past
// the edge, and a line tighter than Anton's own clipped the tops of the
// capitals on a phone (owner, 2026-12-09: "business name is cut off").

/** Each capital's advance, as a share of the font size. */
const ANTON_ADVANCE: Readonly<Record<string, number>> = {
  A: 0.485, B: 0.479, C: 0.474, D: 0.493, E: 0.412, F: 0.399, G: 0.485, H: 0.499, I: 0.227,
  J: 0.466, K: 0.472, L: 0.397, M: 0.746, N: 0.498, O: 0.486, P: 0.472, Q: 0.494, R: 0.477,
  S: 0.461, T: 0.396, U: 0.474, V: 0.469, W: 0.712, X: 0.484, Y: 0.446, Z: 0.41,
  " ": 0.234, "&": 0.52, ".": 0.229, "'": 0.214, "-": 0.311, "1": 0.331,
};

/** Anything not measured (other digits, accented capitals, other scripts): a little over the widest usual capital. */
const ANTON_OTHER = 0.5;

/** Anton's height above the baseline and below it, as shares of the size. */
export const ANTON_ASCENT = 1.176;
export const ANTON_DESCENT = 0.329;
/** How tall its capitals stand. */
const ANTON_CAP_HEIGHT = 0.859;

/** How wide `text` is in Anton at `size`, with `letterSpacing` between letters. */
export function antonWidth(text: string, size: number, letterSpacing = 0): number {
  const letters = Array.from(text);
  const units = letters.reduce((sum, letter) => sum + (ANTON_ADVANCE[letter] ?? ANTON_OTHER), 0);
  return units * size + letterSpacing * Math.max(0, letters.length - 1);
}

/**
 * The biggest size, between `min` and `max`, at which every one of `lines`
 * fits in `width`. It keeps 3% spare for the way phones round. A line too
 * long even at `min` wraps rather than being cut.
 */
export function antonFitSize(lines: readonly string[], width: number, min: number, max: number, letterSpacing = 0): number {
  const room = width * 0.97;
  let size = max;
  for (const line of lines) {
    const units = antonWidth(line, 1, 0);
    if (units <= 0) continue;
    const gaps = letterSpacing * Math.max(0, Array.from(line).length - 1);
    size = Math.min(size, (room - gaps) / units);
  }
  return Math.max(min, Math.floor(size));
}

/**
 * The style that sets lines of Anton tightly stacked, each `pitch` of the
 * size below the last, without clipping. The line is Anton's own full
 * height, so nothing is cut on a phone, and margins take back the space
 * above the capitals and below the baseline, so the capitals sit `pitch`
 * apart and the first starts at the top.
 */
export function antonStackLine(size: number, pitch: number): { fontSize: number; lineHeight: number; marginTop: number; marginBottom: number } {
  const lineHeight = Math.ceil(size * (ANTON_ASCENT + ANTON_DESCENT));
  const above = Math.round(size * (ANTON_ASCENT - ANTON_CAP_HEIGHT));
  return { fontSize: size, lineHeight, marginTop: -above, marginBottom: Math.round(size * pitch) - lineHeight + above };
}
