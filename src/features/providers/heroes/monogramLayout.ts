// src/features/providers/heroes/monogramLayout.ts
//
// Where each letter of the Monogram hero goes, worked out from the fonts' own
// shapes rather than fixed offsets. Fixed offsets made every pair overlap by a
// different amount: a script L barely touched an H, while a script W ran
// across most of an M, and the pair sat off-centre (owner, 2026-12-01:
// "better positioned, overlapping-wise and the way the letters sit").
//
// The letters sit on stepped levels rather than one line (owner, 2026-12-02:
// "slight overlap and a bit of levels to it"): with two, the script hangs
// lower than the capital; with three, the first capital sits highest, the
// script lowest and the last capital between them. Each script letter crosses
// into the capitals beside it, closer than a touch (owner, 2026-12-02: "closer
// together"), and the whole mark is centred on its ink.
//
// Text is placed by its baseline: each letter's line height is exactly the
// font's ascent plus descent, so its baseline is `ascent × size` below the top
// of its box on iOS, Android and the web alike (both fonts' hhea and typo
// metrics agree, with no line gap).

/** Ink and advance of one capital, in ems: [xMin, xMax, advance, yMin, yMax]. */
type GlyphMetrics = readonly [number, number, number, number, number];

/** Italiana capitals, measured from Italiana_400Regular.ttf with fontTools. */
const ITALIANA: Record<string, GlyphMetrics> = {
  A: [0.03, 0.592, 0.622, 0, 0.705], B: [0.07, 0.535, 0.57, 0, 0.7], C: [0.05, 0.582, 0.617, -0.004, 0.701],
  D: [0.07, 0.572, 0.622, -0.004, 0.701], E: [0.07, 0.49, 0.525, 0, 0.7], F: [0.07, 0.468, 0.503, 0, 0.7],
  G: [0.05, 0.625, 0.649, -0.004, 0.701], H: [0.05, 0.541, 0.591, 0, 0.7], I: [0.07, 0.248, 0.318, 0, 0.7],
  J: [-0.02, 0.223, 0.293, 0, 0.7], K: [0.07, 0.571, 0.601, 0, 0.7], L: [0.07, 0.45, 0.48, 0, 0.7],
  M: [0.065, 0.724, 0.794, 0, 0.7], N: [0.065, 0.528, 0.593, 0, 0.7], O: [0.05, 0.67, 0.72, -0.004, 0.704],
  P: [0.07, 0.522, 0.572, 0, 0.7], Q: [0.05, 0.857, 0.72, -0.208, 0.704], R: [0.07, 0.571, 0.601, 0, 0.7],
  S: [0.035, 0.48, 0.515, -0.001, 0.702], T: [0.03, 0.46, 0.49, 0, 0.7], U: [0.07, 0.564, 0.629, -0.004, 0.7],
  V: [0.03, 0.56, 0.59, -0.005, 0.7], W: [0.03, 0.816, 0.846, -0.005, 0.7], X: [0.03, 0.521, 0.551, 0, 0.7],
  Y: [0.03, 0.503, 0.533, 0, 0.7], Z: [0.035, 0.51, 0.545, 0, 0.7],
};

/** Pinyon Script capitals, measured from PinyonScript_400Regular.ttf. They
 *  swing well past their advance (W draws to 1.47em but steps on 0.84em). */
const PINYON: Record<string, GlyphMetrics> = {
  A: [0, 1.034, 0.795, -0.002, 0.686], B: [0, 1.006, 0.797, -0.001, 0.703], C: [0.146, 0.838, 0.628, -0.128, 0.716],
  D: [0, 0.985, 0.792, -0.003, 0.676], E: [0, 0.739, 0.485, -0.139, 0.684], F: [0, 1.092, 0.612, 0, 0.769],
  G: [0, 0.731, 0.527, -0.001, 0.703], H: [0, 1.183, 0.853, -0.001, 0.688], I: [0, 0.993, 0.651, -0.001, 0.68],
  J: [-0.255, 0.945, 0.596, -0.362, 0.684], K: [0, 1.274, 0.843, -0.007, 0.706], L: [0, 1.025, 0.75, -0.012, 0.684],
  M: [0, 1.243, 0.935, -0.001, 0.726], N: [0, 1.385, 0.724, -0.009, 0.73], O: [0.019, 0.733, 0.548, -0.001, 0.684],
  P: [0, 0.862, 0.629, -0.001, 0.687], Q: [0, 0.869, 0.702, -0.142, 0.684], R: [0.02, 0.914, 0.857, -0.001, 0.684],
  S: [0, 0.887, 0.514, -0.001, 0.684], T: [0, 1.131, 0.55, -0.001, 0.745], U: [0, 0.769, 0.504, -0.001, 0.684],
  V: [0, 0.89, 0.502, -0.021, 0.749], W: [0, 1.466, 0.841, -0.021, 0.706], X: [0, 1.139, 0.851, -0.001, 0.701],
  Y: [0.015, 0.913, 0.63, -0.112, 0.701], Z: [0.02, 0.875, 0.779, -0.023, 0.688],
};

/** A letter neither table knows: as wide and as deep as the widest, so its
 *  box never cuts it off. */
const UNKNOWN_CAPITAL: GlyphMetrics = [-0.02, 0.86, 0.85, -0.21, 0.71];
const UNKNOWN_SCRIPT: GlyphMetrics = [-0.26, 1.47, 0.94, -0.37, 0.77];

const FONTS = {
  capital: { family: "Italiana_400Regular", ascent: 0.928, descent: 0.25, glyphs: ITALIANA, unknown: UNKNOWN_CAPITAL },
  script: { family: "PinyonScript_400Regular", ascent: 0.86328125, descent: 0.38427734375, glyphs: PINYON, unknown: UNKNOWN_SCRIPT },
} as const;

type FontKind = keyof typeof FONTS;

/** Sizes before any shrinking to fit. */
const TWO_CAPITAL_SIZE = 205;
const TWO_SCRIPT_SIZE = 148;
const THREE_CAPITAL_SIZE = 170;
const THREE_SCRIPT_SIZE = 128;
const ONE_CAPITAL_SIZE = 205;

/** Two letters: the script starts this far across the capital's ink, so it
 *  covers about half of it (owner, 2026-12-02: "closer together", then "the
 *  second letter should overlap the first one a bit more"). */
const TWO_OVERLAP = 0.48;
/** Three letters: the script reaches this share of its own width over each
 *  capital, but never more than its cap of that capital. It crosses the first
 *  capital further than the last (owner, 2026-12-02: "overlap the first one a
 *  bit more"). */
const THREE_OVERLAP_FIRST = 0.32;
const THREE_MAX_COVER_FIRST = 0.55;
const THREE_OVERLAP = 0.24;
const THREE_MAX_COVER = 0.42;
/** How far each letter sits below the first capital's baseline, as a share of
 *  the capital's size: the levels. */
const TWO_SCRIPT_DROP = 0.2;
const THREE_SCRIPT_DROP = 0.2;
const THREE_LAST_DROP = 0.1;

/** The widest the mark may draw: inside a 375pt phone's 24pt margins, with a little to spare. */
export const MONOGRAM_MAX_WIDTH = 300;

/** Empty room around the ink, so anti-aliasing and rounding never touch an edge. */
const EDGE = 6;

export interface MonogramGlyph {
  char: string;
  fontFamily: string;
  fontSize: number;
  /** The text box, relative to the mark. */
  left: number;
  top: number;
  width: number;
  lineHeight: number;
  /** From the box's left edge to where the letter starts drawing from. */
  paddingLeft: number;
}

export interface MonogramLayout {
  width: number;
  height: number;
  glyphs: MonogramGlyph[];
}

interface Placed {
  char: string;
  kind: FontKind;
  size: number;
  /** Where the letter starts drawing from, and its baseline, before centring. */
  x: number;
  baseline: number;
  m: GlyphMetrics;
}

function metricsFor(char: string, kind: FontKind): GlyphMetrics {
  const plain = char.normalize("NFD").charAt(0).toUpperCase();
  return FONTS[kind].glyphs[plain as keyof typeof ITALIANA] ?? FONTS[kind].unknown;
}

function placed(char: string, kind: FontKind, size: number, x: number, baseline: number): Placed {
  return { char, kind, size, x, baseline, m: metricsFor(char, kind) };
}

const inkLeft = (p: Placed) => p.x + p.m[0] * p.size;
const inkRight = (p: Placed) => p.x + p.m[1] * p.size;
const inkTop = (p: Placed) => p.baseline - p.m[4] * p.size;
const inkBottom = (p: Placed) => p.baseline - p.m[3] * p.size;

function arrange(letters: string[]): Placed[] {
  const [first, second, third] = letters;
  if (!first) return [];
  if (!second) return [placed(first, "capital", ONE_CAPITAL_SIZE, 0, 0)];

  if (!third) {
    const capital = placed(first, "capital", TWO_CAPITAL_SIZE, 0, 0);
    const capitalWidth = inkRight(capital) - inkLeft(capital);
    const script = placed(second, "script", TWO_SCRIPT_SIZE, 0, TWO_SCRIPT_DROP * TWO_CAPITAL_SIZE);
    script.x = inkLeft(capital) + TWO_OVERLAP * capitalWidth - script.m[0] * script.size;
    return [capital, script];
  }

  const left = placed(first, "capital", THREE_CAPITAL_SIZE, 0, 0);
  const right = placed(third, "capital", THREE_CAPITAL_SIZE, 0, THREE_LAST_DROP * THREE_CAPITAL_SIZE);
  const script = placed(second, "script", THREE_SCRIPT_SIZE, 0, THREE_SCRIPT_DROP * THREE_CAPITAL_SIZE);
  const scriptWidth = (script.m[1] - script.m[0]) * script.size;
  const capitalWidth = (p: Placed) => (p.m[1] - p.m[0]) * p.size;
  const overLeft = Math.min(THREE_OVERLAP_FIRST * scriptWidth, THREE_MAX_COVER_FIRST * capitalWidth(left));
  const overRight = Math.min(THREE_OVERLAP * scriptWidth, THREE_MAX_COVER * capitalWidth(right));
  const gap = scriptWidth - overLeft - overRight;
  script.x = inkRight(left) - overLeft - script.m[0] * script.size;
  right.x = inkRight(left) + gap - right.m[0] * right.size;
  return [left, script, right];
}

/**
 * The monogram's letters laid out: one capital; a capital crossed by a script
 * letter; or two capitals with a script letter crossing between them.
 */
export function monogramLayout(letters: string[]): MonogramLayout {
  const raw = arrange(letters.slice(0, 3));
  if (raw.length === 0) return { width: 0, height: 0, glyphs: [] };

  const minX = Math.min(...raw.map(inkLeft));
  const maxX = Math.max(...raw.map(inkRight));
  const minY = Math.min(...raw.map(inkTop));
  const maxY = Math.max(...raw.map(inkBottom));
  // Shrink the whole mark together, so a wide pair keeps its proportions.
  const scale = Math.min(1, MONOGRAM_MAX_WIDTH / (maxX - minX));

  const glyphs = raw.map((p): MonogramGlyph => {
    const font = FONTS[p.kind];
    const size = p.size * scale;
    const x = (p.x - minX) * scale + EDGE;
    const baseline = (p.baseline - minY) * scale + EDGE;
    // The box reaches from the furthest the letter draws left (or its start)
    // to the furthest it draws right (or its advance), with room either side:
    // a phone cuts off whatever a letter draws outside its own text box.
    const room = 0.08 * size;
    const boxLeft = x + Math.min(0, p.m[0]) * size - room;
    const boxRight = x + Math.max(p.m[1], p.m[2]) * size + room;
    return {
      char: p.char,
      fontFamily: font.family,
      fontSize: size,
      left: boxLeft,
      top: baseline - font.ascent * size,
      width: boxRight - boxLeft,
      lineHeight: (font.ascent + font.descent) * size,
      paddingLeft: x - boxLeft,
    };
  });

  return {
    width: (maxX - minX) * scale + 2 * EDGE,
    height: (maxY - minY) * scale + 2 * EDGE,
    glyphs,
  };
}
