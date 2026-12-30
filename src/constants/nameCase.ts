// src/constants/nameCase.ts
//
// Branding → Name's lettering for the business name at the top of the page:
// capitals (AA), exactly as they wrote it (Ab), set as a name (Aa: a name
// typed in capitals comes out as "Hair by Lisa") or lowercase (aa). Nothing picked keeps
// the page style's own lettering, which is capitals on most styles, lowercase
// on a few (Studio, Capsule) and title case on Novel. Saved as the
// ninth part of profile_theme (providerThemes.encodeThemeKey), so no column.

/** The provider's pick. Null (nothing picked) is the style's own lettering. */
export type NameCase = 'upper' | 'asWritten' | 'normal' | 'lower';

/** In the order Branding shows them: AA, Ab, Aa, aa. */
export const NAME_CASES: readonly NameCase[] = ['upper', 'asWritten', 'normal', 'lower'];

/** How a style letters the name on its own, before any pick. */
export type OwnNameCase = NameCase | 'title';

export function isNameCase(value: string | null | undefined): value is NameCase {
  return value === 'upper' || value === 'asWritten' || value === 'normal' || value === 'lower';
}

function titleCase(text: string): string {
  return text
    .split(/(\s+)/)
    .map(part => (part.trim() ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
    .join('');
}

// Joining words a name keeps lowercase when it's set from capitals
// ("HAIR BY LISA" → "Hair by Lisa"), unless one starts the name.
const JOINING_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'x', '&']);

/** A word that already reads as a name: a capital, then small letters, with
 *  at most one more capital inside ("Lisa", "McKenzie", "DeLuxe"). */
function readsAsName(word: string): boolean {
  const letters = word.match(/\p{L}/gu);
  if (!letters || letters.length < 2) return true;
  const [first, ...rest] = letters;
  if (first !== first!.toUpperCase() || first === first!.toLowerCase()) return false;
  const innerCapitals = rest.filter(l => l === l.toUpperCase() && l !== l.toLowerCase()).length;
  return innerCapitals < rest.length && innerCapitals <= 1;
}

/** Every letter is a capital (and there are at least two letters). */
function isAllCapitals(word: string): boolean {
  const letters = word.match(/\p{L}/gu);
  return !!letters && letters.length >= 2 && word === word.toUpperCase() && word !== word.toLowerCase();
}

/** Any name set as a name, word by word: "HAIR BY LISA" and "hAiR bY lIsA"
 *  → "Hair by Lisa", "JO'S LASH-LOUNGE" → "Jo's Lash-Lounge". A word that
 *  already reads as a name is left alone ("McKenzie"), and a word of capitals
 *  with no vowel stays in capitals, as it's almost always initials ("TKB"). */
function asName(text: string): string {
  let wordIndex = 0;
  return text
    .split(/(\s+)/)
    .map(part => {
      if (!part.trim()) return part;
      const index = wordIndex++;
      const lower = part.toLowerCase();
      if (index > 0 && JOINING_WORDS.has(lower)) return lower;
      if (isAllCapitals(part) && !/[aeiouy]/i.test(part)) return part;
      if (readsAsName(part)) return part;
      return lower.replace(/(^[^\p{L}]*|-)(\p{L})/gu, (_match, before: string, letter: string) => before + letter.toUpperCase());
    })
    .join('');
}

/**
 * The business name (or a piece of it) as the page letters it: in the
 * provider's pick when they made one, otherwise in the style's own case.
 * Every top that used to force `name.toUpperCase()` goes through this, so a
 * pick reaches all of them.
 */
export function letterName(text: string, own: OwnNameCase, picked: NameCase | null): string {
  switch (picked ?? own) {
    case 'upper': return text.toUpperCase();
    case 'lower': return text.toLowerCase();
    case 'title': return titleCase(text);
    // Aa, its own pick (owner, 2026-12-30): the name set as a name however
    // it was typed ("hair BY lisa" → "Hair by Lisa"). Anyone whose own
    // lettering is on purpose ("iLash") has Ab to keep it exactly.
    case 'normal': return asName(text);
    // Ab: exactly as they typed it, always (owner: "TKB Beauty").
    default: return text;
  }
}
