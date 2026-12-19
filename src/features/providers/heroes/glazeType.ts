// src/features/providers/heroes/glazeType.ts
//
// Glaze's name lettering, measured: how big the wordmark can be set at a
// width, from the real advance widths of Fraunces Soft Black (cut from the
// Fraunces variable font at opsz 144, wght 900, SOFT 100, WONK 0 and measured
// with fontTools on 2026-12-17). Kept apart from GlazeHero so tests can check
// the sums without drawing anything.

import { Platform } from "react-native";

/** Each letter's advance as a share of the font size. */
const ADVANCE: Readonly<Record<string, number>> = {
  a: 0.506, b: 0.545, c: 0.465, d: 0.547, e: 0.478, f: 0.38, g: 0.511, h: 0.576, i: 0.288, j: 0.278,
  k: 0.57, l: 0.287, m: 0.852, n: 0.577, o: 0.523, p: 0.554, q: 0.534, r: 0.452, s: 0.431, t: 0.366,
  u: 0.553, v: 0.501, w: 0.778, x: 0.527, y: 0.514, z: 0.459,
  A: 0.729, B: 0.713, C: 0.666, D: 0.768, E: 0.635, F: 0.599, G: 0.725, H: 0.815, I: 0.406, J: 0.545,
  K: 0.791, L: 0.605, M: 0.934, N: 0.754, O: 0.756, P: 0.694, Q: 0.746, R: 0.754, S: 0.594, T: 0.684,
  U: 0.723, V: 0.726, W: 1.093, X: 0.718, Y: 0.669, Z: 0.61,
  "0": 0.659, "1": 0.451, "2": 0.608, "3": 0.564, "4": 0.621, "5": 0.572, "6": 0.615, "7": 0.529, "8": 0.621, "9": 0.623,
  " ": 0.172, "&": 0.927, "'": 0.22, ".": 0.29, "-": 0.34, ",": 0.288, "!": 0.306, "?": 0.582, "@": 0.889,
};

/** A letter the table doesn't have (an accented one, say): about an average lowercase. */
const OTHER = 0.56;

/** How the name is set: its tracking (as a share of the size), the room kept
 *  beside its first and last letters, the smallest share of the width it may
 *  stand on one line, how many points under the full fit it sits, and how
 *  many letters (spaces aside) one line holds before it runs on two. */
export type GlazeWordSpacing = {
  tracking: number;
  edge: number;
  oneLineMin: number;
  shrink: number;
  lineLetters: number;
};

/** The app: tight, after the reference, 2 points under the full fit, and up to
 *  11 letters on a line, which sit comfortably on an iPhone 17 (owner,
 *  2026-12-19: "11 can fit comfortably, just reduce by like 2 in app Glaze and
 *  then if more then goes under"). */
export const GLAZE_APP_SPACING: GlazeWordSpacing = { tracking: -0.045, edge: 0, oneLineMin: 0.2, shrink: 2, lineLetters: 11 };

/** The website: on a browser the heavy letters ran into each other and the
 *  last one lost its edge (owner, 2026-12-19: "too squashed", "cut off", and
 *  "the text of business name is a problem in web"), so a little air between
 *  them and room at both ends. The app keeps its own. */
export const GLAZE_WEB_SPACING: GlazeWordSpacing = {
  tracking: 0.015,
  edge: 0.06,
  oneLineMin: 0.18,
  shrink: 0,
  lineLetters: Number.POSITIVE_INFINITY,
};

/** The spacing for where this is running. */
export const GLAZE_SPACING: GlazeWordSpacing = Platform.OS === "web" ? GLAZE_WEB_SPACING : GLAZE_APP_SPACING;

/** How far its tallest lowercase letter reaches above the baseline (0.755)
 *  and its lowest goes under it (0.245), as shares of the size. */
export const GLAZE_WORD_ASCENT = 0.78;
export const GLAZE_WORD_DESCENT = 0.26;
/** An accent over a letter reaches 0.945; a name with one keeps room for it. */
const ACCENTED_ASCENT = 0.96;

/** The room above the baseline a name needs: more when it carries an accent. */
export function glazeWordAscent(text: string): number {
  return /[\u00C0-\uFFFF]/.test(text) ? ACCENTED_ASCENT : GLAZE_WORD_ASCENT;
}

/** From one line's baseline to the next, when the name runs on two. */
export const GLAZE_WORD_PITCH = 0.92;

/** How wide a line is at a size: its letters' advances and the tracking between them. */
export function glazeLineWidth(line: string, size: number, spacing: GlazeWordSpacing = GLAZE_SPACING): number {
  const letters = [...line];
  const advance = letters.reduce((sum, letter) => sum + (ADVANCE[letter] ?? OTHER), 0);
  return size * (advance + spacing.tracking * Math.max(0, letters.length - 1));
}

/** The biggest size, up to `max`, at which a line fits the width. */
function fitLine(line: string, width: number, max: number, spacing: GlazeWordSpacing): number {
  const atOne = glazeLineWidth(line, 1, spacing) + spacing.edge;
  if (atOne <= 0) return max;
  return Math.min(max, Math.floor(width / atOne) - spacing.shrink);
}

/**
 * The name as Glaze sets it: as big as fits the width, at most `max`. A name
 * with more letters than a line holds, or too long to stay big on one line
 * (under the spacing's oneLineMin of the width tall), breaks at the space
 * nearest its middle and runs on two lines, each fitted.
 */
export function glazeWordType(
  name: string,
  width: number,
  max: number,
  spacing: GlazeWordSpacing = GLAZE_SPACING,
): { lines: string[]; size: number } {
  const whole = name.trim().replace(/\s+/g, " ");
  if (!whole || width <= 0) return { lines: [], size: 0 };
  const one = fitLine(whole, width, max, spacing);
  const tooMany = whole.replace(/\s/g, "").length > spacing.lineLetters;
  if (!tooMany && one >= width * spacing.oneLineMin) return { lines: [whole], size: one };
  const middle = whole.length / 2;
  let split = -1;
  for (let i = 0; i < whole.length; i += 1) {
    if (whole[i] === " " && (split < 0 || Math.abs(i - middle) < Math.abs(split - middle))) split = i;
  }
  if (split < 0) return { lines: [whole], size: one };
  const first = whole.slice(0, split);
  const second = whole.slice(split + 1);
  const two = Math.min(fitLine(first, width, max, spacing), fitLine(second, width, max, spacing));
  return tooMany || two > one ? { lines: [first, second], size: two } : { lines: [whole], size: one };
}

/** How tall the wordmark stands at a size over so many lines. */
export function glazeWordHeight(size: number, lines: number, text = ""): number {
  if (lines <= 0 || size <= 0) return 0;
  return Math.ceil(size * (glazeWordAscent(text) + GLAZE_WORD_DESCENT + GLAZE_WORD_PITCH * (lines - 1)));
}

/** Jost Light's letters as shares of the size, rounded up a little from the
 *  font file (lowercase average 0.451, capitals 0.592, space 0.3), so a fitted
 *  word always has a breath of room. */
function jostLightWidth(text: string, size: number): number {
  let sum = 0;
  for (const letter of text) {
    sum += letter === " " ? 0.3 : /[a-z]/.test(letter) ? 0.47 : /[A-Z]/.test(letter) ? 0.62 : 0.52;
  }
  return sum * size;
}

/** The menu card's category name: at most 46, and on one line down to 30. */
const MENU_WORD_MAX = 46;
const MENU_WORD_ONE_LINE_MIN = 30;
/** Two lines must still fit the card's 300 high: 32 at most, 20 at least. */
const MENU_WORD_TWO_LINE_MAX = 32;
const MENU_WORD_MIN = 20;
/** Jost reaches 1.07 above the baseline and 0.375 under it; iOS cuts the tops
 *  off a shorter line. */
export const GLAZE_JOST_LINE = 1.46;

/**
 * The size and lines of the menu card's category name, fitted to the card
 * rather than shrunk on the phone: the web can't shrink words to fit, so it
 * cut "Pre made Wig installs" to "Pre made…" at full size (owner,
 * 2026-12-18). A name too long for one line at 30 breaks at the space nearest
 * its middle.
 */
export function glazeMenuWordType(name: string, width: number): { lines: string[]; size: number; lineHeight: number } {
  const whole = name.trim().replace(/\s+/g, " ");
  const set = (lines: string[], size: number) => ({ lines, size, lineHeight: Math.ceil(size * GLAZE_JOST_LINE) });
  if (!whole || width <= 0) return set(whole ? [whole] : [], MENU_WORD_MAX);
  const fit = (line: string, max: number) => Math.min(max, Math.floor(width / jostLightWidth(line, 1)));
  const one = fit(whole, MENU_WORD_MAX);
  if (one >= MENU_WORD_ONE_LINE_MIN) return set([whole], one);
  const middle = whole.length / 2;
  let split = -1;
  for (let i = 0; i < whole.length; i += 1) {
    if (whole[i] === " " && (split < 0 || Math.abs(i - middle) < Math.abs(split - middle))) split = i;
  }
  if (split < 0) return set([whole], Math.max(MENU_WORD_MIN, one));
  const first = whole.slice(0, split);
  const second = whole.slice(split + 1);
  const two = Math.min(fit(first, MENU_WORD_TWO_LINE_MAX), fit(second, MENU_WORD_TWO_LINE_MAX));
  return two > one ? set([first, second], Math.max(MENU_WORD_MIN, two)) : set([whole], Math.max(MENU_WORD_MIN, one));
}
