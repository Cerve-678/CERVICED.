// Room round a business name in a handwritten script, so a phone doesn't
// cut its loops off.
//
// Pinyon Script's capital N swings well left of the letter, its last "d" or
// "l" runs a third of the size past its own width, and its capitals loop
// above the line. A phone draws text only inside the Text's own box, so
// those strokes were cut off (owner, 2026-12-09: "the pinyon script is cut
// off, n for example"; 2026-12-10: "the N etc ... even other letters").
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

/** How far a script's strokes reach past its box, as a share of its size. */
const ACROSS = 0.35;
const DOWN = 0.2;

type Edge = "Top" | "Bottom" | "Left" | "Right";
const EDGES: Edge[] = ["Top", "Bottom", "Left", "Right"];
const AXIS: Record<Edge, "Vertical" | "Horizontal"> = { Top: "Vertical", Bottom: "Vertical", Left: "Horizontal", Right: "Horizontal" };

/** The room either side of a name in this font at this size, or null for a font that needs none. */
export function scriptRoom(fontFamily: string | undefined, fontSize: number | undefined): { across: number; down: number } | null {
  if (!fontFamily || !fontSize || !SCRIPT_FAMILIES.has(fontFamily)) return null;
  return { across: Math.ceil(fontSize * ACROSS), down: Math.ceil(fontSize * DOWN) };
}

function edgeValue(flat: TextStyle, kind: "padding" | "margin", edge: Edge): TextStyle["padding"] {
  return flat[`${kind}${edge}`] ?? flat[`${kind}${AXIS[edge]}`] ?? flat[kind];
}

/** The style with room for a script's loops added on every side; the style unchanged for any other font. */
export function withScriptRoom(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  const room = scriptRoom(typeof flat.fontFamily === "string" ? flat.fontFamily : undefined, typeof flat.fontSize === "number" ? flat.fontSize : undefined);
  if (!room) return style;
  const extra: Record<string, number> = {};
  for (const edge of EDGES) {
    const add = edge === "Top" || edge === "Bottom" ? room.down : room.across;
    const padding = edgeValue(flat, "padding", edge) ?? 0;
    const margin = edgeValue(flat, "margin", edge) ?? 0;
    // A percentage or "auto" can't take the room back exactly, so that side is left as it was.
    if (typeof padding !== "number" || typeof margin !== "number") continue;
    extra[`padding${edge}`] = padding + add;
    extra[`margin${edge}`] = margin - add;
  }
  return [style, extra as TextStyle];
}
