// src/features/providers/heroes/glazeType.ts
//
// Glaze's name lettering, measured: how big the wordmark can be set at a
// width, from the real advance widths of Fraunces Soft Black (cut from the
// Fraunces variable font at opsz 144, wght 900, SOFT 100, WONK 0 and measured
// with fontTools on 2026-12-17). Kept apart from GlazeHero so tests can check
// the sums without drawing anything.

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

/** The wordmark's tight spacing, as the reference's: -4.5% of the size. */
export const GLAZE_WORD_TRACKING = -0.045;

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
export function glazeLineWidth(line: string, size: number): number {
  const letters = [...line];
  const advance = letters.reduce((sum, letter) => sum + (ADVANCE[letter] ?? OTHER), 0);
  return size * (advance + GLAZE_WORD_TRACKING * Math.max(0, letters.length - 1));
}

/** The biggest size, up to `max`, at which a line fits the width. */
function fitLine(line: string, width: number, max: number): number {
  const atOne = glazeLineWidth(line, 1);
  if (atOne <= 0) return max;
  return Math.min(max, Math.floor(width / atOne));
}

/** Below this a name on one line stops reading as the page's sign. */
const ONE_LINE_MIN = 0.2;

/**
 * The name as Glaze sets it: as big as fits the width, at most `max`. A name
 * too long to stay big on one line (under a fifth of the width tall) breaks
 * at the space nearest its middle and runs on two lines, each fitted.
 */
export function glazeWordType(name: string, width: number, max: number): { lines: string[]; size: number } {
  const whole = name.trim().replace(/\s+/g, " ");
  if (!whole || width <= 0) return { lines: [], size: 0 };
  const one = fitLine(whole, width, max);
  if (one >= width * ONE_LINE_MIN) return { lines: [whole], size: one };
  const middle = whole.length / 2;
  let split = -1;
  for (let i = 0; i < whole.length; i += 1) {
    if (whole[i] === " " && (split < 0 || Math.abs(i - middle) < Math.abs(split - middle))) split = i;
  }
  if (split < 0) return { lines: [whole], size: one };
  const first = whole.slice(0, split);
  const second = whole.slice(split + 1);
  const two = Math.min(fitLine(first, width, max), fitLine(second, width, max));
  return two > one ? { lines: [first, second], size: two } : { lines: [whole], size: one };
}

/** How tall the wordmark stands at a size over so many lines. */
export function glazeWordHeight(size: number, lines: number, text = ""): number {
  if (lines <= 0 || size <= 0) return 0;
  return Math.ceil(size * (glazeWordAscent(text) + GLAZE_WORD_DESCENT + GLAZE_WORD_PITCH * (lines - 1)));
}
