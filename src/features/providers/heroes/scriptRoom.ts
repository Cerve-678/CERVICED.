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
// the picked font's whole style or borrows only its fontFamily.
//
// Owner, 2026-12-24 ("business name fonts are cut off when some fonts are
// chosen"): every top now letters the name in the picked font, and a top that
// keeps its own tight line (Parlour's 1.02, Signpost's 1.12) cut the tops off
// Classic, Bodoni or Shrikhand too, which need a line of 1.2. So any other
// Business Name Font on a line shorter than its lineFloor (nameFontWidths)
// gets the shortfall as room above. Any other font is left alone.
//
// Owner, 2026-12-24 (Glaze in Bubbly: "some of the letter etc cuts of still
// ... enure these thibgs dont happen to other fonts and templetes"): a name
// font whose letters reach past their own width at all (Shrikhand's slant,
// Italiana's tails) gets that much room at the sides too, as a script does.
//
// Owner, 2026-12-19 ("Aestheticsby N"): "too much gap between aesthetics and
// n in some of the tops". The name fonts give a script a 1.7 line, from when
// a tall line was all that kept its loops, and a name that wrapped had all of
// that between its two lines. The room above does that job now, so a line
// taller than the font stands is drawn at the font's height, and what it had
// to spare goes above and below the whole name: one line stays where it was.
//
// Owner, 2027-01-01: "some time in all caps fonts get cut off". The room above
// a tight line only knew the Business Name Fonts, so the faces a page style
// letters its own words in (Anton's capitals on Arc and Bento, DM Serif
// Display on Spotlight's 1.02 line, Prata, Bodoni, Jost) still lost their
// tops on an iPhone. Every font the app registers now has its measured floor
// (FONT_LINE_FLOORS), and any non-script font on a line below it gets the
// shortfall as room above, whether or not it is a name font.

import { Platform, StyleSheet, type StyleProp, type TextStyle } from "react-native";
import { PROVIDER_FONTS } from "../../../constants/providerFonts";
import { FONT_LINE_FLOORS, NAME_FONT_METRICS } from "./nameFontWidths";

/** Measured from each font file (fontTools, 2026-12-19), as shares of the size.
 *  across: the furthest any letter, "&" or accented capital reaches past its
 *  own width on either side (Monsieur La Doulaise's swash 1.02, Pinyon's N
 *  0.66, Mrs Saint Delafield 0.55, Great Vibes' T 0.48, ...), rounded up.
 *  height: the font's own line height, or its tallest accented capital over
 *  its descent if that stands higher, which a line must be at least for iOS
 *  to keep the tops. Every handwritten face the app ships is here, the
 *  Signature name fonts and the ones the page styles letter their own words
 *  in (Reel's Mrs Saint Delafield, Zebra's Italianno, Plush's Ms Madi, ...). */
const SCRIPT_METRICS: Record<string, { across: number; height: number }> = {
  GreatVibes_400Regular: { across: 0.5, height: 1.39 },
  PinyonScript_400Regular: { across: 0.7, height: 1.29 },
  Sacramento_400Regular: { across: 0.35, height: 1.46 },
  "Allura-Regular": { across: 0.45, height: 1.25 },
  "Parisienne-Regular": { across: 0.45, height: 1.37 },
  "MsMadi-Regular": { across: 0.5, height: 1.32 },
  "MrsSaintDelafield-Regular": { across: 0.55, height: 1.52 },
  "Italianno-Regular": { across: 0.45, height: 1.25 },
  "MonsieurLaDoulaise-Regular": { across: 1.05, height: 1.56 },
  "Ephesis-Regular": { across: 0.5, height: 1.3 },
  // Ballet's "f" sweeps a tail 1.49 back under the letters before it, and its
  // F runs 1.01 past its own width (measured 2026-12-20, with Mea Culpa's N 0.64).
  "Ballet-Regular": { across: 1.5, height: 1.9 },
  "MeaCulpa-Regular": { across: 0.65, height: 1.46 },
  // Measured 2026-12-29: Hurricane's tails reach 0.39, Lavishly Yours' 0.45,
  // and Splash's brush strokes 0.55 and a line of 1.63.
  "Hurricane-Regular": { across: 0.4, height: 1.4 },
  "LavishlyYours-Regular": { across: 0.45, height: 1.6 },
  "Splash-Regular": { across: 0.55, height: 1.65 },
  DancingScript_700Bold: { across: 0.35, height: 1.2 },
  Pacifico_400Regular: { across: 0.35, height: 1.76 },
  Lobster_400Regular: { across: 0.35, height: 1.25 },
};

const SCRIPT_FAMILIES = new Set([
  ...PROVIDER_FONTS.filter(font => font.collection === "signature").map(font => font.fontFamily),
  ...Object.keys(SCRIPT_METRICS),
]);

/** The Business Name Fonts that aren't scripts: room above a tight line only. */
const NAME_FAMILIES = new Set(PROVIDER_FONTS.map(font => font.fontFamily).filter(family => !SCRIPT_FAMILIES.has(family)));

/** A reach under a tenth of the size is a sliver of one odd letter (Playfair's
 *  f, Prata's j), lost in the room round the name; past it, a whole stroke. */
const NAME_REACH_MIN = 0.1;

/** How far past its own width any letter of a non-script name font reaches,
 *  as a share of the size, where it reaches that far: Shrikhand's slant
 *  (0.21), Righteous' and Fredoka's first strokes, Italiana's and Cormorant's
 *  tails. A phone cuts that off at the Text's edge just as it does a script's
 *  loops (owner, 2026-12-24: "ensure these things dont happen to other fonts"). */
const NAME_REACH: ReadonlyMap<string, number> = new Map(
  [...NAME_FAMILIES].flatMap(family => {
    const metrics = NAME_FONT_METRICS[family];
    const reach = metrics ? Math.max(0, ...metrics.lead, ...metrics.trail) / 1000 : 0;
    return reach >= NAME_REACH_MIN ? [[family, reach] as const] : [];
  }),
);

/** The least room either side of any script, as a share of its size. */
const ACROSS = 0.35;
const DOWN = 0.2;

type Edge = "Top" | "Bottom" | "Left" | "Right";
const EDGES: Edge[] = ["Top", "Bottom", "Left", "Right"];
const AXIS: Record<Edge, "Vertical" | "Horizontal"> = { Top: "Vertical", Bottom: "Vertical", Left: "Horizontal", Right: "Horizontal" };

/** The room round a name in this font at this size, or null for a font that
 *  needs none: a script all round, any other font the app ships above a tight line. A line set tighter than the font's own height needs the
 *  shortfall again above it, where iOS lets the letters out. */
export function scriptRoom(
  fontFamily: string | undefined,
  fontSize: number | undefined,
  lineHeight?: number,
): { across: number; down: number; up: number } | null {
  if (!fontFamily || !fontSize) return null;
  if (!SCRIPT_FAMILIES.has(fontFamily)) {
    const floor = FONT_LINE_FLOORS[fontFamily] ?? NAME_FONT_METRICS[fontFamily]?.lineFloor;
    const short = floor && lineHeight ? Math.ceil(fontSize * floor - lineHeight) : 0;
    const across = Math.ceil(fontSize * (NAME_REACH.get(fontFamily) ?? 0));
    return short > 0 || across > 0 ? { across, down: 0, up: Math.max(0, short) } : null;
  }
  const metrics = SCRIPT_METRICS[fontFamily];
  const across = Math.ceil(fontSize * Math.max(ACROSS, metrics?.across ?? ACROSS));
  const down = Math.ceil(fontSize * DOWN);
  const short = lineHeight ? Math.max(0, fontSize * (metrics?.height ?? 1.25) - lineHeight) : 0;
  return { across, down, up: down + Math.ceil(short) };
}

/** How much taller this style's line is than its script stands; 0 for any
 *  other font, or a line with nothing to spare. */
function scriptSlack({ fontFamily, fontSize, lineHeight }: TextStyle): number {
  const height = typeof fontFamily === "string" ? SCRIPT_METRICS[fontFamily]?.height : undefined;
  if (!height || typeof fontSize !== "number" || typeof lineHeight !== "number") return 0;
  return Math.max(0, Math.round(lineHeight) - Math.ceil(fontSize * height));
}

/** How close two lines of a script sit when each is its own Text, as a share
 *  of the font's height: a small overlap, as a name is lettered by hand. */
const STACKED = 0.82;

/** How far to pull up a script's second line on a top that draws each line of
 *  the name as its own Text (Poster), in the style both lines share. 0 for any
 *  other font, whose lines keep the top's own spacing. */
export function scriptLineLift(style: StyleProp<TextStyle>): number {
  const flat = StyleSheet.flatten(style) ?? {};
  const slack = scriptSlack(flat);
  if (slack === 0) return 0;
  const paddingTop = typeof flat.paddingTop === "number" ? flat.paddingTop : 0;
  const line = Math.round(flat.lineHeight as number);
  return paddingTop + line - Math.round((line - slack) * STACKED);
}

function edgeValue(flat: TextStyle, kind: "padding" | "margin", edge: Edge): TextStyle["padding"] {
  return flat[`${kind}${edge}`] ?? flat[`${kind}${AXIS[edge]}`] ?? flat[kind];
}

/** The style with room for a script's loops added on every side, or for any
 *  other font's tops above a line tighter than it stands; the style unchanged
 *  when it needs none. */
export function withScriptRoom(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  const room = scriptRoom(
    typeof flat.fontFamily === "string" ? flat.fontFamily : undefined,
    typeof flat.fontSize === "number" ? flat.fontSize : undefined,
    typeof flat.lineHeight === "number" ? flat.lineHeight : undefined,
  );
  if (!room) return style;
  const extra: Record<string, number> = {};
  const slack = scriptSlack(flat);
  const spare: Record<Edge, number> = { Top: Math.floor(slack / 2), Bottom: Math.ceil(slack / 2), Left: 0, Right: 0 };
  if (slack > 0) extra["lineHeight"] = Math.round(flat.lineHeight as number) - slack;
  for (const edge of EDGES) {
    const add = edge === "Top" ? room.up : edge === "Bottom" ? room.down : room.across;
    const padding = edgeValue(flat, "padding", edge) ?? 0;
    const margin = edgeValue(flat, "margin", edge) ?? 0;
    // A percentage or "auto" can't take the room back exactly, so that side is left as it was.
    if (typeof padding !== "number" || typeof margin !== "number") continue;
    extra[`padding${edge}`] = padding + add + spare[edge];
    extra[`margin${edge}`] = margin - add;
  }
  return [style, extra as TextStyle];
}

/** withScriptRoom for a script word beside another text on one baseline
 *  (alignItems "baseline"). A phone works out where a text's letters stand
 *  without its own paddingTop, so the room above the loops dropped the word
 *  below the line by that much (owner, 2026-12-20: After Dark's "Signature
 *  Services"). This lifts it back and moves the same amount from the margin
 *  below to the one above, so the row is as tall as it is on the website,
 *  which counts the room itself. */
export function withScriptRoomOnLine(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const roomy = withScriptRoom(style);
  if (roomy === style || Platform.OS === "web") return roomy;
  const { paddingTop, marginTop, marginBottom } = StyleSheet.flatten(roomy) ?? {};
  if (typeof paddingTop !== "number" || typeof marginTop !== "number" || typeof marginBottom !== "number") return roomy;
  return [roomy, { marginTop: marginTop + paddingTop, marginBottom: marginBottom - paddingTop, transform: [{ translateY: -paddingTop }] }];
}
