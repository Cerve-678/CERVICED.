// Branding → Layout: how a provider's page opens and how the rest of it
// arrives. Owner's picks, 2026-12-09, from .claude/mockups/profile-intros.html
// and profile-scroll-reveals.html. App only for now: the web page stays still.
//
// Added 2026-12-10 at the owner's ask: the intros Open from the line (same
// mockup) and Soft focus (provider-page-openings.html), and the Sharpen reveal.
// Added later that day: the Dealt in reveal (profile-scroll-reveals.html) and
// Iris (section-reveals-new.html).
//
// Both are stored in profile_theme (parts 11 and 12, see providerThemes.ts),
// so there's no migration and an older build simply ignores them.

/** The intro that plays once when a client opens the page. */
export type PageIntro = 'none' | 'softFocus' | 'nameWindow' | 'marquee' | 'flipThrough' | 'openFromLine';

/** How each section of the page arrives as the client scrolls to it. */
export type PageReveal = 'still' | 'rise' | 'sharpen' | 'unfold' | 'dealtIn' | 'iris';

export const DEFAULT_PAGE_INTRO: PageIntro = 'none';
export const DEFAULT_PAGE_REVEAL: PageReveal = 'still';

export const PAGE_INTROS: readonly PageIntro[] = ['none', 'softFocus', 'nameWindow', 'marquee', 'flipThrough', 'openFromLine'];
export const PAGE_REVEALS: readonly PageReveal[] = ['still', 'rise', 'sharpen', 'unfold', 'dealtIn', 'iris'];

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

/** Name window's screen colour. Their name is cut out of the screen, so the
 *  screen has to differ from what shows through the letters. On most pages
 *  that's their top (a photo or their colours), under a screen in their
 *  content area's colour. A page with no content area (Typeset, Serenade,
 *  Spotlight and the rest of `barePage`) is one colour from top to bottom,
 *  and the sections are still hidden while the intro plays, so a screen in
 *  that colour cut the name out of the same colour and nothing read (owner,
 *  2026-12-11: "doesn't show properly client side"). There the screen is the
 *  page's ink instead, and the name shows in the page's own colour. */
export function nameWindowScreen(sheet: string, ink: string, barePage: boolean): string {
  return barePage ? ink : sheet;
}

/** Name window's line length: a name this long or shorter sits on one line
 *  ("Glow", "Lash Co", "Studio Nour"); up to twice that and a little, two
 *  lines; longer, three. */
const NAME_WINDOW_LINE_LETTERS = 11;

/** The longest line, in letters, when `words` are split before each index in `breaks`. */
function longestLine(words: readonly string[], breaks: readonly number[]): number {
  const cuts = [0, ...breaks, words.length];
  let longest = 0;
  for (let i = 0; i < cuts.length - 1; i++) {
    longest = Math.max(longest, words.slice(cuts[i], cuts[i + 1]).join(' ').length);
  }
  return longest;
}

/** The lines an intro writes the name on: the whole name, every word of it,
 *  in reading order. A short name is one line; a longer one is broken between
 *  words onto two or three lines of as even a length as the words allow, so
 *  the letters stay big. `lineLetters` is how many letters fit one line: Name
 *  window's big letters by default, more for Open from the line's small capitals. */
export function introLines(name: string, lineLetters = NAME_WINDOW_LINE_LETTERS): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const whole = words.join(' ');
  if (words.length === 1 || whole.length <= lineLetters) return [whole];
  const lineCount = Math.min(words.length, whole.length <= lineLetters * 2 + 2 ? 2 : 3);
  // Try every place to break (names are a handful of words) and keep the
  // split whose longest line is shortest; the first such split wins a tie.
  let best: number[] = [];
  let bestLongest = Infinity;
  for (let a = 1; a < words.length; a++) {
    if (lineCount === 2) {
      const longest = longestLine(words, [a]);
      if (longest < bestLongest) { best = [a]; bestLongest = longest; }
      continue;
    }
    for (let b = a + 1; b < words.length; b++) {
      const longest = longestLine(words, [a, b]);
      if (longest < bestLongest) { best = [a, b]; bestLongest = longest; }
    }
  }
  const cuts = [0, ...best, words.length];
  return cuts.slice(0, -1).map((from, i) => words.slice(from, cuts[i + 1]).join(' '));
}
