// src/constants/nameCase.ts
//
// Branding → Name's lettering for the business name at the top of the page:
// capitals (AA), as they wrote it (Ab; a name typed in capitals comes out
// as a name) or lowercase (aa). Nothing picked keeps
// the page style's own lettering, which is capitals on most styles, lowercase
// on a few (Studio, Capsule) and title case on Novel. Saved as the
// ninth part of profile_theme (providerThemes.encodeThemeKey), so no column.

/** The provider's pick. Null (nothing picked) is the style's own lettering. */
export type NameCase = 'upper' | 'asWritten' | 'lower';

/** In the order Branding shows them: AA, Ab, aa. */
export const NAME_CASES: readonly NameCase[] = ['upper', 'asWritten', 'lower'];

/** How a style letters the name on its own, before any pick. */
export type OwnNameCase = NameCase | 'title';

export function isNameCase(value: string | null | undefined): value is NameCase {
  return value === 'upper' || value === 'asWritten' || value === 'lower';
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
    // "As written", except a name typed all in capitals is set as a name, as
    // that's almost always the caps lock and not the look they want (owner,
    // 2026-12-30). Deliberate mixes ("McKenzie", "iLash") and all-lowercase
    // names ("nailsbyjo") stay exactly as typed; AA keeps the capitals.
    default: return isAllCapitals(text) ? fromCapitals(text) : text;
  }
}
