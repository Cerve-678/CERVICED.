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

/** What a top's name is drawn at when it sets no size of its own. */
const FALLBACK_SIZE = 28;

/** The picked font over `base`, the top's own name style, or null to keep the
 *  top's own lettering. Thin scripts are drawn larger, with the taller line
 *  their loops need, as everywhere else the font shows. */
export function pickedFace(base: StyleProp<TextStyle>, pickedFont: string | null | undefined): TextStyle | null {
  if (!pickedFont) return null;
  const size = StyleSheet.flatten(base)?.fontSize ?? FALLBACK_SIZE;
  const fontSize = size * resolveProviderFontScale(pickedFont);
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
