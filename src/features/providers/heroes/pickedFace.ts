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
import { isScriptFont, resolveProviderFontFamily, resolveProviderFontScale, resolveProviderNameLineHeight } from "../../../constants/providerFonts";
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

const LETTER_AT = new Map(Array.from(NAME_FONT_CHARSET, (letter, at) => [letter, at] as const));

/** How wide `text` is in `fontFamily` at size 1, from the font's own
 *  measurements (nameFontWidths), or null for a face that wasn't measured.
 *  An accented letter is as wide as its letter, a letter not measured as the
 *  font's widest capital. */
export function nameTextUnits(fontFamily: string, text: string): number | null {
  const metrics = NAME_FONT_METRICS[fontFamily];
  if (!metrics) return null;
  let thousandths = 0;
  for (const letter of text.normalize("NFD").replace(/\p{M}/gu, "")) {
    const at = LETTER_AT.get(letter === "\u2019" ? "'" : letter);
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
 *  in `ownFamily` at `size`; Infinity when nothing can be measured. */
function fitAcross(size: number, lines: readonly string[], family: string, ownFamily: string, tracking: number): number {
  let fitted = Infinity;
  for (const line of lines) {
    const own = nameTextUnits(ownFamily, line);
    const picked = nameTextUnits(family, line);
    if (!own || !picked) continue;
    const gaps = tracking * Math.max(0, Array.from(line).length - 1);
    fitted = Math.min(fitted, (size * (own + gaps)) / (picked + gaps));
  }
  return Math.floor(fitted);
}

/** For a top drawn by ChromeText: how wide a line runs in the picked font, as
 *  a share of the size, from the font's own widths, or undefined to keep the
 *  top's own measure. A script gets an eighth more for the swashes at its ends,
 *  as Velvet's own Great Vibes does. */
export function pickedMeasure(pickedFont: string | null | undefined): ((line: string) => number) | undefined {
  if (!pickedFont) return undefined;
  const family = resolveProviderFontFamily(pickedFont);
  const swash = isScriptFont(pickedFont) ? 1.12 : 1;
  return line => (nameTextUnits(family, line) ?? Array.from(line).length * 0.6) * swash;
}
