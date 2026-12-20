// src/features/providers/heroes/afterglowType.ts
//
// Afterglow's lettering, measured: how a name splits into its chunky part and
// its handwriting, how big each is set at a width, and where the handwriting
// crosses the chunky word's foot. The letter widths are the real advances of
// League Spartan ExtraBold and Allura, read from the font files with
// fontTools on 2026-12-19. (Allura took over from Sacramento the same day, at
// the owner's pick.) Kept apart from AfterglowHero so tests can check the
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
  a: 0.453, b: 0.382, c: 0.312, d: 0.374, e: 0.319, f: 0.285, g: 0.415, h: 0.455, i: 0.226, j: 0.215, k: 0.344, l: 0.234, m: 0.583,
  n: 0.404, o: 0.347, p: 0.369, q: 0.457, r: 0.314, s: 0.296, t: 0.226, u: 0.444, v: 0.314, w: 0.549, x: 0.409, y: 0.415, z: 0.421,
  A: 0.847, B: 0.653, C: 0.534, D: 0.868, E: 0.716, F: 0.529, G: 0.798, H: 0.75, I: 0.43, J: 0.573, K: 0.558, L: 0.412, M: 1.095,
  N: 0.784, O: 0.705, P: 0.538, Q: 0.669, R: 0.538, S: 0.591, T: 0.336, U: 0.526, V: 0.613, W: 0.975, X: 0.679, Y: 0.526, Z: 0.523,
  "0": 0.549, "1": 0.312, "2": 0.583, "3": 0.54, "4": 0.469, "5": 0.546, "6": 0.516, "7": 0.416, "8": 0.49, "9": 0.497,
  " ": 0.219, "&": 0.697, "'": 0.145, ".": 0.181, "-": 0.376,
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

/** The handwriting's line: Allura stands 1.25 of its size (0.8 above its
 *  baseline, 0.45 below), and the line's spare room splits above and below. */
export const AFTERGLOW_SCRIPT_LINE = 1.3;
const SCRIPT_BASELINE = 0.8 + (AFTERGLOW_SCRIPT_LINE - 1.25) / 2;

export function afterglowHeavyWidth(text: string, size: number): number {
  const letters = [...text];
  return size * (letters.reduce((sum, l) => sum + (HEAVY_ADVANCE[l] ?? OTHER), 0) + AFTERGLOW_TRACKING * Math.max(0, letters.length - 1));
}

export function afterglowScriptWidth(text: string, size: number): number {
  return size * [...text].reduce((sum, l) => sum + (SCRIPT_ADVANCE[l] ?? OTHER), 0);
}

/** The words that make a name a business rather than a person. */
const BUSINESS_WORD = /^(the|and|my|your|co|company|ltd|uk|london|studios?|salons?|spa|bars?|rooms?|lounge|house|suite|society|club|academy|clinic|boutique|parlou?r|collective|collection|lab|world|empire|palace|place|corner|shop|sets?|looks?|installs?|nails?|nailz|lash(es|ed)?|lashez|brows?|browz|hairs?|hairstylist|wigs?|braids?|braided|braider|locs|curls?|barbers?|barbershop|cuts?|fades?|beauty|beautician|skin|skincare|facials?|aesthetics?|esthetics|aesthetician|makeup|mua|artist|artistry|glam|glow|glo|gloss|glossy|glazed|polish(ed)?|tips|touch|wax|waxing|waxed|threading|tan|tans|tanning|massage|wellness|holistics?|therapy|cosmetics|slay(ed|s)?|styles?|stylist|styled|minks?|pink|luxe|luxury|bliss|bespoke|doll|dolls|queen|babe|babes|divine|angel|angels|haus|hause|box|zone|lane|hq|ldn|leeds|leicester|liverpool|manchester|birmingham|nottingham|clinique|chateau|beaute|beautiful|bridal|claws|klaws|crylics|gels?|colours?|tress(es)?|extensions|minked|manicured?|nailed|nailbar|lashbar|lashroom|laid|layed|roots|faces?|hands|tricks|transformations|cosmetic|keratin|addict|perfect|unique|heaven|paradise|effect|image|vision|essence)$/i;

/** What comes before a "by" that was written joined to it ("minksbyfifii"): the
 *  work, which is how it's told from a "by" inside a name or a place (Ruby,
 *  Abby, Whitby). From the joined names providers and listings really use. */
const WORK = "(?:nail|lash|brow|hair|beaut|aesthet|mink|styl|crylic|braid|slay|laid|layed|layer|glam|glow|glaze|beat|face|facial|claw|klaw|make-?up|paint|polish|lace|doll|crown|sets|tress|touch|curat|blowout|inject|lift|tame|tailor|brush|manicur|done|craft|enhanc|tips|wig|locs|gels|skin|wax|tans|filler|looks|aura|pretty|diva|cuts|fade|barber)";
const JOINED = new RegExp(`^(.*?${WORK}.*?)[_.]*by[_.]*(.*)$`, "i");
const STARTS_BY = /^by[_.]*(.+)$/i;
const HAS_WORK = new RegExp(WORK, "i");

/**
 * The name either side of its "by", however it was typed: "Glazed by Nia",
 * "Aestheticsby N", "minksbyfifii", "CuratedByCilva", "brows byafnan". Null
 * when it has none. A name that opens with it ("By Alexia") has nothing before.
 */
function splitAtBy(name: string): { before: string; who: string } | null {
  const spaced = /^(?:(.+?)\s+)?by\s+(.+)$/i.exec(name);
  if (spaced?.[2]) return { before: spaced[1] ?? "", who: spaced[2] };
  const words = name.split(" ");
  for (const [i, word] of words.entries()) {
    const ahead = words.slice(0, i);
    const after = words.slice(i + 1);
    const joined = JOINED.exec(word) ?? /^(.*[a-z])By([A-Z].*)$/.exec(word);
    if (joined?.[1]) {
      const who = [joined[2], ...after].filter(Boolean).join(" ");
      if (who) return { before: [...ahead, joined[1]].join(" "), who };
    }
    const starts = STARTS_BY.exec(word);
    if (starts?.[1] && HAS_WORK.test(words[i - 1] ?? "")) return { before: ahead.join(" "), who: [starts[1], ...after].join(" ") };
  }
  return null;
}

/** Capitals run together in a script ("BEATBYLIZ" → "Liz"); initials and
 *  short forms ("SJ", "LDN") stay as they are. */
function outOfCapitals(text: string, shortest: number): string {
  return text.split(" ").map(word => (word.length >= shortest && word === word.toUpperCase() ? word.charAt(0) + word.slice(1).toLowerCase() : word)).join(" ");
}

/** Their name is a person's own ("Amara Okafor"): two or three plain words,
 *  none of them one a business would use. When it's unclear this says yes, and
 *  the name is kept whole, which is the safe way to be wrong. */
export function afterglowIsPerson(name: string): boolean {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.length >= 2 && words.length <= 3 && !splitAtBy(words.join(" "))
    && words.every(word => /^[\p{L}'’.-]+$/u.test(word) && !/['’]s$/i.test(word) && !BUSINESS_WORD.test(word));
}

export interface AfterglowName {
  heavy: string;
  script: string;
  /** Their own name, kept whole and as they wrote it. */
  person: boolean;
  /** The handwriting is what they do, not part of their name. */
  trade: boolean;
}

/**
 * The name as Afterglow splits it (owner, 2026-12-19): at its "by", whose name
 * is always the part in the handwriting ("Aesthetics by N" is never "aesthetic
 * artist"); a person's own name whole, over what they do; one word the same;
 * and any other name with its last word in the handwriting.
 */
export function afterglowName(name: string, trade: string): AfterglowName {
  const trimmed = name.trim().replace(/\s+/g, " ");
  const by = splitAtBy(trimmed);
  if (by) {
    const who = outOfCapitals(by.who, 3);
    return by.before ? { heavy: by.before, script: `by ${who}`, person: false, trade: false } : { heavy: "by", script: who, person: false, trade: false };
  }
  const words = trimmed.split(" ").filter(Boolean);
  if (words.length < 2) return { heavy: trimmed, script: trade, person: false, trade: true };
  if (afterglowIsPerson(trimmed)) return { heavy: trimmed, script: trade, person: true, trade: true };
  // "Skin & Co": a lone "&" never ends the chunky part.
  const cut = /^(&|and|\+)$/i.test(words[words.length - 2]!) && words.length > 2 ? 2 : 1;
  return { heavy: words.slice(0, -cut).join(" "), script: outOfCapitals(words.slice(-cut).join(" "), 4), person: false, trade: false };
}

/** The name split at its "by", however it's typed ("Aestheticsby N",
 *  "minksbyfifii", "Hair by Temi"): what comes before and who it's by; null
 *  when it has none. Pinstripe splits its name here too. */
export function nameAtBy(name: string): { before: string; who: string } | null {
  const by = splitAtBy(name.trim().replace(/\s+/g, " "));
  return by ? { before: by.before, who: outOfCapitals(by.who, 3) } : null;
}

/** Who the About meets: the person after "by", or a person's own first name;
 *  null for a business name, which has nobody to name. */
export function afterglowPerson(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/g, " ");
  const by = splitAtBy(trimmed);
  const first = by ? outOfCapitals(by.who, 3).split(" ")[0] : afterglowIsPerson(trimmed) ? trimmed.split(" ")[0] : null;
  const who = first?.replace(/[^\p{L}\p{N}]+$/u, "");
  return who ? who.charAt(0).toUpperCase() + who.slice(1) : null;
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
/** A name of up to this many letters stays on one line, however small that
 *  makes it (owner, 2026-12-19: 11 letters fit on the same line, as Glaze). */
export const AFTERGLOW_LINE_LETTERS = 11;

/** The chunky part's lines and size at a width. */
export function afterglowHeavyType(text: string, width: number): { lines: string[]; size: number } {
  const fit = (lines: readonly string[], max: number) => Math.min(max, Math.floor(width / Math.max(0.2, ...lines.map(line => afterglowHeavyWidth(line, 1)))));
  const one = fit([text], ONE_LINE_MAX);
  const letters = text.replace(/\s/g, "").length;
  if (one >= ONE_LINE_MIN || !text.includes(" ") || letters <= AFTERGLOW_LINE_LETTERS) return { lines: [text], size: one };
  const lines = twoLines(text);
  return { lines, size: fit(lines, TWO_LINE_MAX) };
}

/** The handwriting's size under a chunky word of `heavySize`. */
export function afterglowScriptSize(text: string, heavySize: number, width: number): number {
  if (!text) return 0;
  // Allura's small letters stand 0.30 of its size against Sacramento's 0.24,
  // so it's set a little smaller to look the same size.
  const wanted = Math.min(80, Math.max(46, Math.round(heavySize * 0.7)));
  return Math.max(22, Math.min(wanted, Math.floor(width / Math.max(0.2, afterglowScriptWidth(text, 1)))));
}

/** A word with a letter that stands tall crosses the chunky word from lower
 *  down; one without ("me", "services") sits closer, so it still touches. */
const TALL = /[A-ZÀ-Þbdfhkl]/;

/** The margins that put the handwriting's line across the chunky word's foot. */
export function afterglowCross(text: string, heavySize: number, scriptSize: number): { marginTop: number; marginBottom: number } {
  // Allura's tall letters reach 0.60 of its size, its small ones 0.30.
  const drop = TALL.test(text) ? 0.39 : 0.41;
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
