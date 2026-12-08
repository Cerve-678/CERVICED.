// src/constants/nameCase.ts
//
// Branding → Name's lettering for the business name at the top of the page:
// capitals (AA), as they wrote it (Ab) or lowercase (aa). Nothing picked keeps
// the page style's own lettering, which is capitals on most styles, lowercase
// on a few (Studio, Capsule, Mercury) and title case on Novel. Saved as the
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
    default: return text;
  }
}
