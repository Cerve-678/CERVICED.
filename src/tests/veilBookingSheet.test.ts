import type { PageStyleKey } from '../constants/pageStyles';
import { contrastRatio, encodeThemeKey, SHEET_OPTIONS } from '../constants/providerThemes';
import { mapProviderProfileData } from '../features/providers/profileMapper';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';

// Owner, 2026-12-09: on Sheer, Sheer Floating, Sheer Boxed and Artist the
// booking sheet was always the same dark brown (the veil's fixed card), whoever
// the artist was. It takes the artist's own content-area colour instead.

const sheet = (key: string) => SHEET_OPTIONS.find(o => o.key === key)!.color;

function paletteOn(style: PageStyleKey, sheetColour: string, accent: string | null = null) {
  const provider = mapProviderProfileData({
    slug: 'studio-o',
    display_name: 'Studio O',
    service_category: 'Lashes',
    accent_color: accent,
    profile_theme: encodeThemeKey('app', sheetColour, undefined, undefined, style),
    services: [],
  } as any);
  return buildProviderPagePalette(provider);
}

describe('the booking sheet on a veil page', () => {
  it.each(['sheer', 'sheerFloating', 'sheerBoxed', 'artist'] as PageStyleKey[])(
    'takes the content-area colour on %s',
    style => {
      expect(paletteOn(style, sheet('blush')).bookingSheetColour).toBe(sheet('blush'));
      expect(paletteOn(style, sheet('wine')).bookingSheetColour).toBe(sheet('wine'));
    },
  );

  it('keeps the Book and Continue buttons visible on it, pale or dark', () => {
    for (const key of ['milk', 'blush', 'black', 'wine']) {
      for (const accent of ['#000000', '#FFFFFF', '#E9799F']) {
        const palette = paletteOn('sheer', sheet(key), accent);
        expect(contrastRatio(palette.bookingSheetAccent, palette.bookingSheetColour)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('leaves every other style on its card colour, their accent made to read on that card', () => {
    const palette = paletteOn('classic', sheet('blush'));
    expect(palette.bookingSheetColour).toBe(palette.OP.card);
    expect(contrastRatio(palette.bookingSheetAccent, palette.bookingSheetColour)).toBeGreaterThanOrEqual(3);
  });
});
