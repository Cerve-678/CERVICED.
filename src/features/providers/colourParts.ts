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

export type ColourPart = 'accent' | 'card' | 'backdrop' | 'sheet';

/** The colours this style draws, in the order the picker offers them. */
export function colourPartsFor(style: PageStyle): readonly ColourPart[] {
  if (style.veilPage) return ['accent', 'backdrop', 'sheet'];
  if (style.barePage) return ['accent', 'card', 'backdrop'];
  return ['accent', 'card', 'backdrop', 'sheet'];
}
