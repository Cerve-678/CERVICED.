// src/features/providers/colourParts.ts
// Which colours "Make your own" offers on each page style. The styles share
// four saved colours but don't lay them out the same way: a style with a
// content area has a top (Backdrop) and a page under it (Content area); one
// without (barePage) is a single page in the Backdrop colour; Sheer and
// Artist (veilPage) put everything on dark glass, with no card colour.
// Offering a colour the style never draws reads as a broken picker (owner,
// 2026-12-20), so colourParts.test.tsx draws every style and checks this list
// against what actually changes colour.

import type { PageStyle } from '../../constants/pageStyles';
import { decodeCustomTheme, parseThemeKey } from '../../constants/providerThemes';

export type ColourPart = 'accent' | 'card' | 'backdrop' | 'sheet';

/** The colours this style draws, in the order the picker offers them. */
export function colourPartsFor(style: PageStyle): readonly ColourPart[] {
  if (style.veilPage) return ['accent', 'backdrop', 'sheet'];
  if (style.barePage) return ['accent', 'card', 'backdrop'];
  return ['accent', 'card', 'backdrop', 'sheet'];
}

/**
 * Whether this page spreads make-your-own colours by role: on a style with no
 * content card, Backdrop is only the page, Card is every box (service rows,
 * policy boxes, panels) and Accent is Book, the titles and the lines, the same
 * on every style (owner, 2026-12-20). A preset colour set keeps the style's
 * own spread, which was drawn for it; so does a style with a content card,
 * whose colours already have one place each. ownColourRoles.test.tsx holds
 * every style to it.
 */
export function spreadsColoursByRole(style: PageStyle, themeKey: string | null | undefined): boolean {
  return !!style.barePage && !style.veilPage && decodeCustomTheme(parseThemeKey(themeKey).base) !== null;
}
