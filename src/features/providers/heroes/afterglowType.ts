// src/features/providers/heroes/afterglowType.ts
//
// Afterglow's lettering, measured: how a name splits into its chunky part and
// its handwriting, how big each is set at a width, and where the handwriting
// crosses the chunky word's foot. The letter widths are the real advances of
// League Spartan ExtraBold and Sacramento, read from the font files with
// fontTools on 2026-12-19. Kept apart from AfterglowHero so tests can check the
// sums without drawing anything.

const HEAVY_ADVANCE: Readonly<Record<string, number>> = {
  a: 0.577, b: 0.572, c: 0.43, d: 0.572, e: 0.506, f: 0.363, g: 0.578, h: 0.569, i: 0.274, j: 0.281, k: 0.544, l: 0.263, m: 0.832,
  n: 0.564, o: 0.522, p: 0.578, q: 0.578, r: 0.414, s: 0.441, t: 0.376, u: 0.562, v: 0.567, w: 0.756, x: 0.559, y: 0.535, z: 0.461,
  A: 0.704, B: 0.569, C: 0.649, D: 0.612, E: 0.538, F: 0.489, G: 0.741, H: 0.645, I: 0.284, J: 0.418, K: 0.607, L: 0.502, M: 0.854,
  N: 0.74, O: 0.75, P: 0.567, Q: 0.739, R: 0.606, S: 0.572, T: 0.516, U: 0.642, V: 0.694, W: 0.951, X: 0.739, Y: 0.619, Z: 0.646,
  "0": 0.598, "1": 0.336, "2": 0.579, "3": 0.545, "4": 0.539, "5": 0.544, "6": 0.567, "7": 0.554, "8": 0.566, "9": 0.567,
  " ": 0.271, "&": 0.708, "'": 0.248, ".": 0.301, "-": 0.376,
};

const SCRIPT_ADVANCE: Readonly<Record<string, number>> = {
  a: 0.344, b: 0.378, c: 0.286, d: 0.365, e: 0.255, f: 0.222, g: 0.304, h: 0.375, i: 0.21, j: 0.166, k: 0.349, l: 0.245, m: 0.639,
  n: 0.445, o: 0.316, p: 0.353, q: 0.304, r: 0.303, s: 0.254, t: 0.233, u: 0.35, v: 0.331, w: 0.463, x: 0.368, y: 0.307, z: 0.359,
  A: 1.057, B: 1.152, C: 0.849, D: 1.022, E: 0.829, F: 1.082, G: 0.867, H: 1.184, I: 0.635, J: 0.565, K: 1.154, L: 0.901, M: 1.329,
  N: 1.128, O: 0.773, P: 0.934, Q: 0.854, R: 1.012, S: 0.821, T: 0.877, U: 0.993, V: 1.035, W: 1.392, X: 0.982, Y: 1.014, Z: 0.911,
  "0": 0.769, "1": 0.33, "2": 0.792, "3": 0.599, "4": 0.801, "5": 0.647, "6": 0.722, "7": 0.646, "8": 0.657, "9": 0.722,
  " ": 0.22, "&": 0.543, "'": 0.122, ".": 0.18, "-": 0.366,
};

/** A letter neither table has (an accented one, say): about a wide lowercase. */
const OTHER = 0.6;

/** The chunky words' tight spacing, as the reference's. */
export const AFTERGLOW_TRACKING = -0.05;

/** A chunky line's height. League Spartan's own is 0.92 of its size, and iOS
 *  cuts the tops off a line set shorter than that. */
export const AFTERGLOW_HEAVY_LINE = 0.95;
/** The baseline's place in that line, from its top. */
const HEAVY_BASELINE = 0.715;

/** The handwriting's line: Sacramento stands 1.46 of its size. */
export const AFTERGLOW_SCRIPT_LINE = 1.5;
const SCRIPT_BASELINE = 0.95;

export function afterglowHeavyWidth(text: string, size: number): number {
  const letters = [...text];
  return size * (letters.reduce((sum, l) => sum + (HEAVY_ADVANCE[l] ?? OTHER), 0) + AFTERGLOW_TRACKING * Math.max(0, letters.length - 1));
}

export function afterglowScriptWidth(text: string, size: number): number {
  return size * [...text].reduce((sum, l) => sum + (SCRIPT_ADVANCE[l] ?? OTHER), 0);
}

/** The words that make a name a business rather than a person. */
const BUSINESS_WORD = /^(the|and|my|your|co|company|ltd|uk|london|studios?|salons?|spa|bars?|rooms?|lounge|house|suite|society|club|academy|clinic|boutique|parlou?r|collective|collection|lab|world|empire|palace|place|corner|shop|sets?|looks?|installs?|nails?|nailz|lash(es|ed)?|lashez|brows?|browz|hairs?|hairstylist|wigs?|braids?|braided|braider|locs|curls?|barbers?|barbershop|cuts?|fades?|beauty|beautician|skin|skincare|facials?|aesthetics?|esthetics|aesthetician|makeup|mua|artist|artistry|glam|glow|glo|gloss|glossy|glazed|polish(ed)?|tips|touch|wax|waxing|waxed|threading|tan|tans|tanning|massage|wellness|holistics?|therapy|cosmetics|slay(ed|s)?|styles?|stylist|styled|minks?|pink|luxe|luxury|bliss|bespoke|doll|dolls|queen|babe|babes|divine|angel|angels)$/i;

/** Their name is a person's own ("Amara Okafor"): two or three plain words,
 *  none of them one a business would use. When it's unclear this says yes, and
 *  the name is kept whole, which is the safe way to be wrong. */
export function afterglowIsPerson(name: string): boolean {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.length >= 2 && words.length <= 3 && words.every(word => /^[\p{L}'’.-]+$/u.test(word) && !/['’]s$/i.test(word) && !BUSINESS_WORD.test(word));
}

/**
 * The name as Afterglow splits it (owner, 2026-12-19): "Glazed by Nia" at its
 * "by"; a person's own name whole, over what they do in the handwriting; one
 * word the same; and any other name with its last word in the handwriting.
 */
export function afterglowName(name: string, trade: string): { heavy: string; script: string; person: boolean } {
  const trimmed = name.trim().replace(/\s+/g, " ");
  const by = /^(.+?)\s+(by\s+.+)$/i.exec(trimmed);
  if (by?.[1] && by[2]) return { heavy: by[1], script: by[2], person: false };
  const words = trimmed.split(" ").filter(Boolean);
  if (words.length < 2) return { heavy: trimmed, script: trade, person: false };
  if (afterglowIsPerson(trimmed)) return { heavy: trimmed, script: trade, person: true };
  // "Skin & Co": a lone "&" never ends the chunky part.
  const cut = /^(&|and|\+)$/i.test(words[words.length - 2]!) && words.length > 2 ? 2 : 1;
  return { heavy: words.slice(0, -cut).join(" "), script: words.slice(-cut).join(" "), person: false };
}

/** Who the About meets: the person after "by", or a person's own first name;
 *  null for a business name, which has nobody to name. */
export function afterglowPerson(name: string): string | null {
  const by = /\bby\s+(\S+)/i.exec(name.trim());
  if (by?.[1]) return by[1];
  return afterglowIsPerson(name) ? name.trim().split(/\s+/)[0] ?? null : null;
}

/** Words split over two lines as evenly as they go. */
function twoLines(text: string): string[] {
  const words = text.split(" ");
  let best = [text];
  let widest = Infinity;
  for (let cut = 1; cut < words.length; cut++) {
    const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
    const width = Math.max(...lines.map(line => afterglowHeavyWidth(line, 1)));
    if (width < widest) { widest = width; best = lines; }
  }
  return best;
}

const ONE_LINE_MAX = 118;
const TWO_LINE_MAX = 96;
/** Under this a name with a space in it reads better over two lines. */
const ONE_LINE_MIN = 84;

/** The chunky part's lines and size at a width. */
export function afterglowHeavyType(text: string, width: number): { lines: string[]; size: number } {
  const fit = (lines: readonly string[], max: number) => Math.min(max, Math.floor(width / Math.max(0.2, ...lines.map(line => afterglowHeavyWidth(line, 1)))));
  const one = fit([text], ONE_LINE_MAX);
  if (one >= ONE_LINE_MIN || !text.includes(" ")) return { lines: [text], size: one };
  const lines = twoLines(text);
  return { lines, size: fit(lines, TWO_LINE_MAX) };
}

/** The handwriting's size under a chunky word of `heavySize`. */
export function afterglowScriptSize(text: string, heavySize: number, width: number): number {
  if (!text) return 0;
  const wanted = Math.min(92, Math.max(54, Math.round(heavySize * 0.8)));
  return Math.max(22, Math.min(wanted, Math.floor(width / Math.max(0.2, afterglowScriptWidth(text, 1)))));
}

/** A word with a letter that stands tall crosses the chunky word from lower
 *  down; one without ("me", "services") sits closer, so it still touches. */
const TALL = /[A-ZÀ-Þbdfhkl]/;

/** The margins that put the handwriting's line across the chunky word's foot. */
export function afterglowCross(text: string, heavySize: number, scriptSize: number): { marginTop: number; marginBottom: number } {
  const drop = TALL.test(text) ? 0.49 : 0.35;
  const fromBaseline = (HEAVY_BASELINE - AFTERGLOW_HEAVY_LINE) * heavySize;
  return {
    marginTop: Math.round(fromBaseline + (drop - SCRIPT_BASELINE) * scriptSize),
    marginBottom: /[gjpqyfz]/.test(text) ? 0 : -Math.round(scriptSize * 0.28),
  };
}

/** Their own words in Afterglow's lowercase, short all-capital words kept
 *  ("BIAB Infill" → "BIAB infill"). A line all in capitals is all lowered. */
export function afterglowLower(text: string): string {
  if (text === text.toUpperCase() && text.trim().includes(" ")) return text.toLowerCase();
  return text.split(" ").map(word => (/^[A-Z]{2,5}$/.test(word) ? word : word.toLowerCase())).join(" ");
}
