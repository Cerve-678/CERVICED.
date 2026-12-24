// The Business Name Font laid over a top's own lettering of the name.
//
// Owner, 2026-12-24: the font picked in Branding → Name should show on every
// page style, not only the ones that were built around it. A top that
// letters the name in its own face keeps that face while the font is on
// Classic (the default); once they pick another, the name is in theirs, at
// the top's own size, capitals and spacing (the rule since 2026-11-19).
//
// pickedFace reads the size from the top's own style, so a top only has to
// lay it over the style it already draws the name with:
//   style={withScriptRoom([layout.name, { color }, pickedFace(layout.name, pickedFont)])}
// withScriptRoom then gives a picked script the room its loops need.

import { StyleSheet, type StyleProp, type TextStyle } from "react-native";
import { resolveProviderFontFamily, resolveProviderFontScale, resolveProviderNameLineHeight } from "../../../constants/providerFonts";
import { NAME_FONT_CHARSET, NAME_FONT_METRICS } from "./nameFontWidths";

/** What a top's name is drawn at when it sets no size of its own. */
const FALLBACK_SIZE = 28;

/** The picked font over `base`, the top's own name style, or null to keep the
 *  top's own lettering. Thin scripts are drawn larger, with the taller line
 *  their loops need, as everywhere else the font shows. */
export function pickedFace(
  base: StyleProp<TextStyle>,
  pickedFont: string | null | undefined,
  /** For a top that measured the name's `lines` to fit its own face: the
   *  picked font is drawn no wider than they were (see pickedFitSize). */
  fit?: { lines: readonly string[]; ownFamily: string },
): TextStyle | null {
  if (!pickedFont) return null;
  const size = StyleSheet.flatten(base)?.fontSize ?? FALLBACK_SIZE;
  const scaled = size * resolveProviderFontScale(pickedFont);
  const fontSize = fit ? Math.min(scaled, fitAcross(size, fit.lines, resolveProviderFontFamily(pickedFont), fit.ownFamily, 0)) : scaled;
  return {
    fontFamily: resolveProviderFontFamily(pickedFont),
    fontSize,
    lineHeight: resolveProviderNameLineHeight(pickedFont, fontSize),
  };
}

/** For a top that draws the name itself (chrome lettering, a ring of words)
 *  and only takes a font name: the picked font's face, or the top's own. */
export function pickedFamily(pickedFont: string | null | undefined, own: string): string {
  return pickedFont ? resolveProviderFontFamily(pickedFont) : own;
}

/** Only the picked font's face, for a top whose name is set in tightly
 *  measured lines (stacked capitals, a name that drops off its panel): the
 *  top keeps its own size and line, and withScriptRoom gives a script the
 *  room above a tight line. Null keeps the top's own face. */
export function pickedFaceOnly(pickedFont: string | null | undefined): Pick<TextStyle, "fontFamily"> | null {
  return pickedFont ? { fontFamily: resolveProviderFontFamily(pickedFont) } : null;
}

const LETTER_AT: ReadonlyMap<string, number> = new Map(Array.from(NAME_FONT_CHARSET, (letter, at) => [letter, at] as const));

/** How wide `text` is in `fontFamily` at size 1, from the font's own
 *  measurements (nameFontWidths), or null for a face that wasn't measured.
 *  An accented letter is as wide as its letter, a letter not measured as the
 *  font's widest capital. */
export function nameTextUnits(fontFamily: string, text: string): number | null {
  const metrics = NAME_FONT_METRICS[fontFamily];
  if (!metrics) return null;
  let thousandths = 0;
  for (const letter of text.normalize("NFD").replace(/\p{M}/gu, "")) {
    const at = LETTER_AT.get(plainLetter(letter));
    thousandths += at === undefined ? metrics.other : (metrics.widths[at] ?? metrics.other);
  }
  return thousandths / 1000;
}

/**
 * The size to draw the picked font at on a top that measured the name to fit
 * its own face (`ownFamily`) at `size`: `size`, or smaller so that no line
 * runs wider in the picked font than it did in the top's own. A top sized for
 * Anton's narrow capitals put Classic, Syne or a script in capitals half as
 * wide again past the edge (owner, 2026-12-24: "business name fonts are cut
 * off when some fonts are chosen"). Never larger, so a narrow pick keeps the
 * top's size. `tracking` is letter spacing as a share of the size, for a top
 * that spaces its letters by size; a fixed spacing is the same either way.
 */
export function pickedFitSize(
  size: number,
  lines: readonly string[],
  pickedFont: string | null | undefined,
  ownFamily: string,
  tracking = 0,
): number {
  return pickedFont ? familyFitSize(size, lines, resolveProviderFontFamily(pickedFont), ownFamily, tracking) : size;
}

/** pickedFitSize for a top handed the picked font's family (Glaze's wordmark):
 *  `size`, or smaller so no line in `family` runs wider than in `ownFamily`. */
export function familyFitSize(size: number, lines: readonly string[], family: string, ownFamily: string, tracking = 0): number {
  if (family === ownFamily) return size;
  const fitted = fitAcross(size, lines, family, ownFamily, tracking);
  return fitted < size ? Math.floor(fitted) : size;
}

/** The largest size at which every line in `family` is no wider than it is
 *  in `ownFamily` at `size`, ink to ink: the letters' widths and how far the
 *  first and last reach past their own (Shrikhand's slant, a script's swash);
 *  Infinity when nothing can be measured. */
function fitAcross(size: number, lines: readonly string[], family: string, ownFamily: string, tracking: number): number {
  let fitted = Infinity;
  for (const line of lines) {
    const own = nameInkUnits(ownFamily, line);
    const picked = nameInkUnits(family, line);
    if (!own || !picked) continue;
    const gaps = tracking * Math.max(0, Array.from(line).length - 1);
    fitted = Math.min(fitted, (size * (own + gaps)) / (picked + gaps));
  }
  return Math.floor(fitted);
}

/** The letter a measured width is read for: an accent dropped, a curly
 *  apostrophe as a straight one. */
function plainLetter(letter: string): string {
  const bare = letter.normalize("NFD").replace(/\p{M}/gu, "");
  return bare === "\u2019" ? "'" : bare;
}

/** How far the ink of `line`'s first letter reaches before it and its last
 *  after it, as shares of the size, in `fontFamily`; null for a face that
 *  wasn't measured. A letter not measured reaches as far as the font's furthest. */
export function nameLineEdges(fontFamily: string, line: string): { lead: number; trail: number } | null {
  const metrics = NAME_FONT_METRICS[fontFamily];
  if (!metrics) return null;
  const letters = Array.from(line.trim());
  if (letters.length === 0) return { lead: 0, trail: 0 };
  const reach = (letter: string, side: readonly number[]) => {
    const at = LETTER_AT.get(plainLetter(letter));
    return (at === undefined ? Math.max(...side) : (side[at] ?? 0)) / 1000;
  };
  return { lead: reach(letters[0] as string, metrics.lead), trail: reach(letters[letters.length - 1] as string, metrics.trail) };
}

/** How wide `line` is drawn in `fontFamily` at size 1, ink to ink: its
 *  letters' widths and the reach of the first and last past them. Null for a
 *  face that wasn't measured. */
export function nameInkUnits(fontFamily: string, line: string): number | null {
  const advance = nameTextUnits(fontFamily, line);
  const edges = nameLineEdges(fontFamily, line);
  return advance === null || !edges ? null : advance + edges.lead + edges.trail;
}

/** How far any of the font's letters reach above (top) and under (bottom) the
 *  baseline, as shares of the size; null for a face that wasn't measured. */
export function nameFontInk(fontFamily: string): { top: number; bottom: number } | null {
  const metrics = NAME_FONT_METRICS[fontFamily];
  return metrics ? { top: metrics.inkTop, bottom: metrics.inkBottom } : null;
}

/** The share of the size above a ChromeText line's baseline: lineRatio less 0.3. */
const CHROME_BASELINE = 0.3;
/** A breath over the tallest letter, for the outline and the swell. */
const CHROME_HEADROOM = 0.04;

/**
 * For a top drawn by ChromeText: its own line and descent, or taller ones
 * when the picked font's letters reach higher or lower than the top's own
 * face does, so nothing is cut off its box (owner, 2026-12-24).
 */
export function pickedChromeBox(
  pickedFont: string | null | undefined,
  own: { lineRatio: number; descent: number },
): { lineRatio: number; descent: number } {
  const ink = pickedFont ? nameFontInk(resolveProviderFontFamily(pickedFont)) : null;
  if (!ink) return own;
  return {
    lineRatio: Math.max(own.lineRatio, ink.top + CHROME_HEADROOM + CHROME_BASELINE),
    descent: Math.max(own.descent, ink.bottom + CHROME_HEADROOM),
  };
}

/** For a top drawn by ChromeText: how wide a line runs in the picked font, as
 *  a share of the size, ink to ink (its letters' widths and how far the first
 *  and last reach past them, a script's swashes included), or undefined to
 *  keep the top's own measure. */
export function pickedMeasure(pickedFont: string | null | undefined): ((line: string) => number) | undefined {
  if (!pickedFont) return undefined;
  const family = resolveProviderFontFamily(pickedFont);
  return line => nameInkUnits(family, line) ?? Array.from(line).length * 0.6;
}
