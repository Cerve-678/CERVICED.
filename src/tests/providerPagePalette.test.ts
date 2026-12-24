import { encodeThemeKey } from '../constants/providerThemes';
import { sectionBand, sheetInk } from '../features/providers/ProfilePageStyle';
import { contrastRatio } from '../constants/providerThemes';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import type { ProviderProfileData } from '../features/providers/profileTypes';

/** A provider with only the branding fields the palette reads. */
function provider(overrides: Partial<ProviderProfileData>): ProviderProfileData {
  return {
    profileTheme: null,
    accentColor: null,
    hasCustomGradient: false,
    gradient: [],
    backgroundImage: null,
    serviceTypes: ['LASHES'],
    providerService: 'LASHES',
    customServiceType: '',
    location: 'Hackney, London',
    businessType: null,
    ...overrides,
  } as unknown as ProviderProfileData;
}

describe('buildProviderPagePalette', () => {
  it('shows the App theme and Classic before the provider loads', () => {
    const palette = buildProviderPagePalette(null);
    expect(palette.pageStyle.key).toBe('classic');
    expect(palette.OP.hero).toBe('#4A2C20');
    expect(palette.adaptiveAccentColor).toBe('#4A2C1E');
    expect(palette.heroKicker).toBe('');
    expect(palette.heroPillLabels).toEqual([]);
  });

  it('inks the hero white over the dark App backdrop and dark over a pale one', () => {
    expect(buildProviderPagePalette(provider({ profileTheme: 'app' })).heroText).toBe('#FFFFFF');
    const blush = buildProviderPagePalette(provider({ profileTheme: 'blush' }));
    expect(blush.heroIsDark).toBe(false);
    expect(blush.heroText).toBe('#26201E');
  });

  it('always treats a background photo as dark', () => {
    const palette = buildProviderPagePalette(provider({ profileTheme: 'blush', backgroundImage: 'https://x/y.jpg' } as Partial<ProviderProfileData>));
    expect(palette.heroIsDark).toBe(true);
  });

  it("prefers the provider's saved accent over the theme's", () => {
    const palette = buildProviderPagePalette(provider({ profileTheme: 'app', accentColor: '#123456' }));
    expect(palette.adaptiveAccentColor).toBe('#123456');
    expect(palette.sectionPalette.accent).toBe('#123456');
    expect(palette.recommendBadgeTheme.accent).toBe('#123456');
  });

  it('names every service type in the kicker, with a custom name for OTHER', () => {
    const palette = buildProviderPagePalette(provider({
      serviceTypes: ['LASHES', 'OTHER', 'LASHES'],
      customServiceType: 'Henna',
    } as Partial<ProviderProfileData>));
    expect(palette.heroKicker).toBe('LASHES · HENNA');
  });

  it('frosts cards from the theme card colour', () => {
    const palette = buildProviderPagePalette(provider({ profileTheme: 'app' }));
    expect(palette.cardBlurTint).toBe('light');
    expect(palette.cardBlurIntensity).toBe(25);
    expect(palette.sectionPalette.cardBackground).toBe(palette.cardBg);
  });
});

describe('the accent on a page with no content area', () => {
  it('lifts the accent as words on the page, but fills buttons with it as picked (Outline on its own brown)', () => {
    const palette = buildProviderPagePalette(provider({ profileTheme: 'app|#F5F1EC|blend|rounded|outline', accentColor: '#4A2C20' }));
    expect(palette.pageStyle.barePage).toBe(true);
    expect(contrastRatio(palette.adaptiveAccentColor, palette.OP.bg)).toBeGreaterThanOrEqual(3);
    expect(palette.accentFill).toBe('#4A2C20');
    expect(palette.sectionPalette.accentFill).toBe('#4A2C20');
  });

  it('keeps a black accent black on a wine Billboard page, on its buttons and in the booking sheet (owner, 2026-12-23)', () => {
    const palette = buildProviderPagePalette(provider({
      profileTheme: 'custom:#5E0921:#F9E9EE:#000000|#5E0921|sheen|rounded|billboard',
      accentColor: '#000000',
    }));
    expect(palette.pageStyle.key).toBe('billboard');
    // Words straight on the wine are still lifted to read there...
    expect(palette.adaptiveAccentColor).not.toBe('#000000');
    // ...but everything filled with their colour is the black they picked.
    expect(palette.accentFill).toBe('#000000');
    // The booking sheet is the pale pink card, where black reads as it is.
    expect(palette.bookingSheetAccent).toBe('#000000');
  });

  it('leaves an accent that already reads as it was picked', () => {
    const palette = buildProviderPagePalette(provider({ profileTheme: 'app|#F5F1EC|blend|rounded|outline', accentColor: '#F2D7DD' }));
    expect(palette.adaptiveAccentColor).toBe('#F2D7DD');
  });

  it('inks a moved price list for the band it now sits on (Latte, Torn Paper)', () => {
    for (const style of ['tornPaper', 'latte'] as const) {
      const theme = encodeThemeKey('app', undefined, undefined, undefined, style);
      const moved = buildProviderPagePalette(provider({ profileTheme: theme, sectionOrder: ['services'] } as Partial<ProviderProfileData>));
      const top = sheetInk(sectionBand(moved.pageStyle, moved.adaptiveAccentColor, moved.OP.bg, 'about'));
      expect(moved.serviceInk.text).toBe(top.text);
      const own = buildProviderPagePalette(provider({ profileTheme: theme, sectionOrder: null } as Partial<ProviderProfileData>));
      expect(own.serviceInk.text).toBe(sheetInk(sectionBand(own.pageStyle, own.adaptiveAccentColor, own.OP.bg, 'services')).text);
    }
  });
});
