// Branding → Layout: how a provider's page opens and how the rest of it
// arrives. Owner's picks, 2026-12-09, from .claude/mockups/profile-intros.html
// and profile-scroll-reveals.html. App only for now: the web page stays still.
//
// Both are stored in profile_theme (parts 11 and 12, see providerThemes.ts),
// so there's no migration and an older build simply ignores them.

/** The intro that plays once when a client opens the page. */
export type PageIntro = 'none' | 'nameWindow' | 'marquee' | 'flipThrough';

/** How each section of the page arrives as the client scrolls to it. */
export type PageReveal = 'still' | 'rise' | 'unfold';

export const DEFAULT_PAGE_INTRO: PageIntro = 'none';
export const DEFAULT_PAGE_REVEAL: PageReveal = 'still';

export const PAGE_INTROS: readonly PageIntro[] = ['none', 'nameWindow', 'marquee', 'flipThrough'];
export const PAGE_REVEALS: readonly PageReveal[] = ['still', 'rise', 'unfold'];

export function isPageIntro(value: unknown): value is PageIntro {
  return typeof value === 'string' && (PAGE_INTROS as readonly string[]).includes(value);
}

export function isPageReveal(value: unknown): value is PageReveal {
  return typeof value === 'string' && (PAGE_REVEALS as readonly string[]).includes(value);
}

/** Flip-through deals their work in, so it needs a few photos to deal. */
export const FLIP_THROUGH_MIN_PHOTOS = 3;
/** The most photos Flip-through deals before the last one opens the page. */
export const FLIP_THROUGH_MAX_PHOTOS = 7;

/** The photos Flip-through deals, in the portfolio's order, or null when there
 *  are too few for it to play. */
export function flipThroughPhotos(uris: readonly (string | null | undefined)[]): string[] | null {
  const photos = uris.filter((uri): uri is string => !!uri).slice(0, FLIP_THROUGH_MAX_PHOTOS);
  return photos.length >= FLIP_THROUGH_MIN_PHOTOS ? photos : null;
}

/** Names short enough to be the window whole ("Glow", "Lash Co"). */
const WHOLE_NAME_MAX_LETTERS = 8;

/** Words that say what the business is rather than who it is. */
const TRADE_WORDS = new Set([
  'studio', 'studios', 'beauty', 'lash', 'lashes', 'brow', 'brows', 'nail', 'nails', 'hair',
  'salon', 'clinic', 'aesthetics', 'bar', 'house', 'room', 'lounge', 'co', 'by', 'the', 'and', '&',
]);
const longestOf = (words: string[]) => words.reduce((longest, word) => (word.length > longest.length ? word : longest), '');

/** The word Name window cuts out of the screen: the whole name when it's
 *  short, otherwise its longest word that isn't a trade word (the first of
 *  equals), so "Studio Nour" is "Nour" and "Lashes by Kemi" is "Kemi". A name
 *  made only of trade words gives its longest word. */
export function introWord(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (clean.length <= WHOLE_NAME_MAX_LETTERS) return clean;
  const words = clean.split(' ');
  return longestOf(words.filter(word => !TRADE_WORDS.has(word.toLowerCase().replace(/[^a-z&]/g, '')))) || longestOf(words);
}
