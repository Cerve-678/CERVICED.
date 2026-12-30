// src/constants/nameCase.ts
//
// Branding → Name's lettering for the business name at the top of the page:
// capitals (AA), exactly as they wrote it (Ab), set as a name (Aa: a name
// typed in capitals comes out as "Hair by Lisa"), lowercase (aa) or with a
// drop cap (the first letter about twice as tall, the rest as written; drawn
// by heroes/NameText). Nothing picked keeps
// the page style's own lettering, which is capitals on most styles, lowercase
// on a few (Studio, Capsule) and title case on Novel. Saved as the
// ninth part of profile_theme (providerThemes.encodeThemeKey), so no column.

/** The provider's pick. Null (nothing picked) is the style's own lettering. */
export type NameCase = 'upper' | 'asWritten' | 'normal' | 'lower' | 'dropCap';

/** In the order Branding shows them: AA, Ab, Aa, aa, then the drop cap. */
export const NAME_CASES: readonly NameCase[] = ['upper', 'asWritten', 'normal', 'lower', 'dropCap'];

/** How a style letters the name on its own, before any pick. */
export type OwnNameCase = NameCase | 'title';

export function isNameCase(value: string | null | undefined): value is NameCase {
  return value === 'upper' || value === 'asWritten' || value === 'normal' || value === 'lower' || value === 'dropCap';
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

/** Every letter is a capital (and there are at least two letters). */
function isAllCapitals(text: string): boolean {
  const letters = text.match(/\p{L}/gu);
  return !!letters && letters.length >= 2 && text === text.toUpperCase() && text !== text.toLowerCase();
}

/** A name typed in capitals, set as a name: "HAIR BY LISA" → "Hair by Lisa",
 *  "JO'S LASH-LOUNGE" → "Jo's Lash-Lounge". A word with no vowel stays in
 *  capitals, as it's almost always initials ("TKB LASHES" → "TKB Lashes"). */
function fromCapitals(text: string): string {
  let wordIndex = 0;
  return text
    .split(/(\s+)/)
    .map(part => {
      if (!part.trim()) return part;
      const index = wordIndex++;
      const lower = part.toLowerCase();
      if (index > 0 && JOINING_WORDS.has(lower)) return lower;
      if (!/[aeiouy]/i.test(part)) return part;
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
    // Aa, its own pick (owner, 2026-12-30): a name typed all in capitals is
    // set as a name. Anything already in mixed or small letters ("TKB
    // Beauty", "iLash", "nailsbyjo") is left as typed.
    case 'normal': return isAllCapitals(text) ? fromCapitals(text) : text;
    // Ab: exactly as they typed it, always (owner: "TKB Beauty"). The drop
    // cap keeps their letters as typed too; only its first one is drawn big.
    default: return text;
  }
}
