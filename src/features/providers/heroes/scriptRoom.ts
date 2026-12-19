// Room round a business name in a handwritten script, so a phone doesn't
// cut its loops off.
//
// Pinyon Script's capital N swings well left of the letter, its last "d" or
// "l" runs a third of the size past its own width, and its capitals loop
// above the line. A phone draws text only inside the Text's own box, so
// those strokes were cut off (owner, 2026-12-09: "the pinyon script is cut
// off, n for example"; 2026-12-10: "the N etc ... even other letters").
//
// Owner, 2026-12-19: "some cursive or script text gets cut off, in the
// marquee for example". The room was one share for every script, 0.35 of the
// size, but Pinyon's capital N runs 0.66 past its own width and Great Vibes'
// T 0.48, so a name lettered in capitals still lost its last letter. And a
// line set tighter than the font's own height (Marquee's 1.15, Zebra's 1.05)
// cuts the tops off on an iPhone, because iOS only centres a line that is at
// least the font's height; on a shorter one the baseline sits at the foot
// and the letters stick out of the top. Each script now has its own measured
// reach, and a tight line gets that much more room above.
//
// withScriptRoom grows the box by that room as padding and gives it back as
// negative margin, on top of whatever padding and margins the top already
// sets, so the name sits exactly where it did with nothing cut. It reads the
// font from the style itself, so it works on every top, whether it spreads
// the picked font's whole style or borrows only its fontFamily. Any font that
// isn't one of the Signature scripts is left alone.

import { StyleSheet, type StyleProp, type TextStyle } from "react-native";
import { PROVIDER_FONTS } from "../../../constants/providerFonts";

const SCRIPT_FAMILIES = new Set(
  PROVIDER_FONTS.filter(font => font.collection === "signature").map(font => font.fontFamily),
);

/** Measured from each font file (fontTools, 2026-12-19), as shares of the size.
 *  across: the furthest any letter or "&" reaches past its own width on either
 *  side (Pinyon's N 0.66, Great Vibes' T 0.48, Allura's T 0.43, Parisienne's
 *  N 0.41, Sacramento's T 0.24), rounded up. height: the font's own line
 *  height, its ascent and descent, which a line must be at least for iOS to
 *  keep the tops. */
const SCRIPT_METRICS: Record<string, { across: number; height: number }> = {
  GreatVibes_400Regular: { across: 0.5, height: 1.27 },
  PinyonScript_400Regular: { across: 0.7, height: 1.25 },
  Sacramento_400Regular: { across: 0.35, height: 1.46 },
  "Allura-Regular": { across: 0.45, height: 1.25 },
  "Parisienne-Regular": { across: 0.45, height: 1.37 },
};

/** The least room either side of any script, as a share of its size. */
const ACROSS = 0.35;
const DOWN = 0.2;

type Edge = "Top" | "Bottom" | "Left" | "Right";
const EDGES: Edge[] = ["Top", "Bottom", "Left", "Right"];
const AXIS: Record<Edge, "Vertical" | "Horizontal"> = { Top: "Vertical", Bottom: "Vertical", Left: "Horizontal", Right: "Horizontal" };

/** The room round a name in this font at this size, or null for a font that
 *  needs none. A line set tighter than the font's own height needs the
 *  shortfall again above it, where iOS lets the letters out. */
export function scriptRoom(
  fontFamily: string | undefined,
  fontSize: number | undefined,
  lineHeight?: number,
): { across: number; down: number; up: number } | null {
  if (!fontFamily || !fontSize || !SCRIPT_FAMILIES.has(fontFamily)) return null;
  const metrics = SCRIPT_METRICS[fontFamily];
  const across = Math.ceil(fontSize * Math.max(ACROSS, metrics?.across ?? ACROSS));
  const down = Math.ceil(fontSize * DOWN);
  const short = lineHeight ? Math.max(0, fontSize * (metrics?.height ?? 1.25) - lineHeight) : 0;
  return { across, down, up: down + Math.ceil(short) };
}

function edgeValue(flat: TextStyle, kind: "padding" | "margin", edge: Edge): TextStyle["padding"] {
  return flat[`${kind}${edge}`] ?? flat[`${kind}${AXIS[edge]}`] ?? flat[kind];
}

/** The style with room for a script's loops added on every side; the style unchanged for any other font. */
export function withScriptRoom(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  const room = scriptRoom(
    typeof flat.fontFamily === "string" ? flat.fontFamily : undefined,
    typeof flat.fontSize === "number" ? flat.fontSize : undefined,
    typeof flat.lineHeight === "number" ? flat.lineHeight : undefined,
  );
  if (!room) return style;
  const extra: Record<string, number> = {};
  for (const edge of EDGES) {
    const add = edge === "Top" ? room.up : edge === "Bottom" ? room.down : room.across;
    const padding = edgeValue(flat, "padding", edge) ?? 0;
    const margin = edgeValue(flat, "margin", edge) ?? 0;
    // A percentage or "auto" can't take the room back exactly, so that side is left as it was.
    if (typeof padding !== "number" || typeof margin !== "number") continue;
    extra[`padding${edge}`] = padding + add;
    extra[`margin${edge}`] = margin - add;
  }
  return [style, extra as TextStyle];
}
