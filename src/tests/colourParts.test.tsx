// Draws every page style and changes one colour at a time, so the colours
// "Make your own" offers on a style (colourParts.ts) are the ones it draws.
import React from 'react';
import { render } from '@testing-library/react-native';

import { getPageStyle, PAGE_STYLES, type PageStyleKey } from '../constants/pageStyles';
import { contrastRatio, encodeCustomTheme, encodeThemeKey } from '../constants/providerThemes';
import { colourPartsFor, type ColourPart } from '../features/providers/colourParts';
import { finishSecondColour, sheenColors } from '../features/providers/ProfileHeroBackdrop';
import { accentOnPage, sheetInk } from '../features/providers/ProfilePageStyle';
import { ProfileStylePreview } from '../features/providers/ProfileStylePreview';

// The page's own contact, hours and About parts read the display settings.
jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('expo-blur', () => ({ BlurView: 'BlurView' }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons', Feather: 'Feather' }));
jest.mock('../components/FramedLogo', () => ({ LogoCircle: () => null }));
// The backdrop is judged apart: on many styles something is drawn over it.
jest.mock('../features/providers/ProfileHeroBackdrop', () => ({
  ...jest.requireActual('../features/providers/ProfileHeroBackdrop'),
  __esModule: true,
  default: () => null,
}));

const FIRST: Record<ColourPart, string> = { backdrop: '#E6CDD3', card: '#FBF3E6', accent: '#8A3355', sheet: '#DDE8DC' };
const SECOND: Record<ColourPart, string> = { backdrop: '#CDD8E6', card: '#E8F3FB', accent: '#33558A', sheet: '#E8DCE6' };

function drawnColours(key: PageStyleKey, c: Record<ColourPart, string>): string[] {
  const page = render(
    <ProfileStylePreview
      themeKey={encodeThemeKey(encodeCustomTheme(c.backdrop, c.card, c.accent), c.sheet, 'blend', 'rounded', key)}
      gradient={[c.backdrop, c.sheet]}
      accent={c.accent}
      backgroundImage={null}
      brandFont="default"
      name="Amara Lashes"
      logoUri={null}
      logoFraming={null}
      metaLabels={['LASHES']}
      pillLabels={['LASHES']}
      kicker="LASHES"
      location="Peckham"
      rating="5.0"
      content={{
        about: 'Soft sets from a quiet studio.',
        categories: ['Lashes', 'Brows'],
        services: [{ name: 'Classic set', minutes: 90, price: 45 }, { name: 'Infill', minutes: 45, price: 30 }],
      }}
      full
    />,
  );
  const found = JSON.stringify(page.toJSON()).match(/#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/g) ?? [];
  page.unmount();
  return found;
}

/** How many places on the page change when only this colour does. */
function placesChanged(key: PageStyleKey, part: ColourPart, before = drawnColours(key, FIRST)): number {
  const after = drawnColours(key, { ...FIRST, [part]: SECOND[part] });
  return before.filter((colour, i) => colour !== after[i]).length + Math.abs(before.length - after.length);
}

describe('the colours each page style offers', () => {
  it.each(PAGE_STYLES.map(style => style.key))('%s offers the colours it draws, and no others', key => {
    const style = getPageStyle(key);
    const before = drawnColours(key, FIRST);
    const places = {
      accent: placesChanged(key, 'accent', before),
      card: placesChanged(key, 'card', before),
      backdrop: placesChanged(key, 'backdrop', before),
      sheet: placesChanged(key, 'sheet', before),
    };
    const offered = colourPartsFor(style);

    expect(places.accent).toBeGreaterThan(0);
    expect(offered.includes('card')).toBe(places.card > 0);
    // A veil page's content area is its booking sheet (veilBookingSheet.test.ts).
    if (!style.veilPage) expect(offered.includes('sheet')).toBe(places.sheet > 0);
    if (style.barePage) expect(places.backdrop).toBeGreaterThan(0);
  });
});

describe('a content area in any colour', () => {
  it('is never painted into the top as a second colour', () => {
    const own = '#C9DAB8';
    expect(finishSecondColour('#7A2E4D', own)).toBe(own);
    expect(finishSecondColour('#7A2E4D', own, own)).not.toBe(own);
    expect(sheenColors('#7A2E4D', own, own)).not.toContain(own);
    // A set's real second colour is still drawn.
    expect(finishSecondColour('#8E3A34', '#C07E6E', own)).toBe('#C07E6E');
  });

  it('keeps its words readable on every colour', () => {
    for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
      const page = `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
      const ink = sheetInk(page);
      const worst = Math.min(contrastRatio(ink.text, page), contrastRatio(ink.sub, page));
      if (worst < 3.5) throw new Error(`${page} reads at ${worst.toFixed(2)}:1`);
    }
  });

  it('lifts an accent that would vanish into it, and leaves any other as picked', () => {
    const cover = getPageStyle('cover');
    expect(contrastRatio(accentOnPage(cover, '#E9C9D2', '#E6CDD3'), '#E6CDD3')).toBeGreaterThanOrEqual(3);
    expect(accentOnPage(cover, '#D98BA6', '#F5F1EC')).toBe('#D98BA6');
  });
});
