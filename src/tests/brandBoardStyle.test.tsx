import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio, toHsl } from '../constants/providerThemes';
import { boxesServices, policiesBringOwnSurface, pourPalette, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  BrandBoardHero, BrandBoardPolicies, brandBoardFace, brandBoardNameFit, brandBoardRing, boardInitial,
} from '../features/providers/heroes/BrandBoardHero';
import { BRAND_BOARD_ACCENT, BRAND_BOARD_CARD, BRAND_BOARD_PAGE, brandBoardColours, brandBoardPolicyTile } from '../features/providers/heroes/brandBoardColours';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));

const NAILS = brandBoardColours(BRAND_BOARD_PAGE, BRAND_BOARD_CARD, BRAND_BOARD_ACCENT);

const palette = (extra: Partial<PageStylePalette> = {}): PageStylePalette => ({
  text: '#FBF1DE', sub: '#FBF1DE', border: '#CCCCCC', separator: '#EEEEEE',
  background: BRAND_BOARD_PAGE, cardBackground: BRAND_BOARD_PAGE, accent: BRAND_BOARD_ACCENT, accentFill: BRAND_BOARD_ACCENT,
  blurTint: 'dark', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('brandBoard'), themeCard: BRAND_BOARD_CARD,
  ...extra,
}) as PageStylePalette;

/** How far apart two hues are, in degrees. */
const hueGap = (a: string, b: string) => {
  const d = Math.abs(toHsl(a)[0] - toHsl(b)[0]) * 360;
  return Math.min(d, 360 - d);
};

describe('Brand board (owner, 2026-12-30, round eight)', () => {
  it('has its own top, titles, sections, policies, services, Book and photos, used by no other style', () => {
    const style = getPageStyle('brandBoard');
    expect(style.name).toBe('Brand board');
    const own = { hero: 'brandBoardTop', heading: 'brandLabel', cards: 'brandTiles', policies: 'brandTiles', serviceLayout: 'brandRows', buttonShape: 'brandArrow', photoLayout: 'brandBento' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'brandBoard')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.brandBoardPage).map(s => s.key)).toEqual(['brandBoard']);
    expect(heroPhotoPickLimit(style)).toBe(1);
    expect(policiesBringOwnSurface(style)).toBe(true);
    expect(boxesServices(style)).toBe(true);
  });

  it('opens in the mockup\'s burgundy and cream with a cherry', () => {
    expect(getPageStyle('brandBoard').ownColours).toEqual({ backdrop: '#6B0F22', card: '#4A0A18', accent: '#C8173E', sheet: '#6B0F22' });
  });

  it('runs About, the photos, the services and the policies, with Hours and Find me last', () => {
    const order = resolveBlockOrder(null, getPageStyle('brandBoard'));
    expect(order.slice(0, 4)).toEqual(['about', 'photos', 'services', 'policies']);
    expect(order[order.length - 1]).toBe('hoursContact');
  });
});

describe('Brand board\'s five colours (owner, 2026-12-30: "multiple colours like the inspos")', () => {
  it('works the mockup\'s own five out of its burgundy and cherry: cream, peach, blush, cherry, burgundy', () => {
    expect(NAILS.five.map(s => s.hex)).toHaveLength(5);
    expect(NAILS.accent.hex).toBe('#C8173E');
    expect(NAILS.deep.hex).toBe('#4A0A18');
    // The cream, peach and blush land close to the mockup's #FBF1DE, #F7C3A0 and #F6C9D3.
    expect(hueGap(NAILS.light.hex, '#FBF1DE')).toBeLessThan(3);
    expect(Math.abs(toHsl(NAILS.light.hex)[2] - toHsl('#FBF1DE')[2])).toBeLessThan(0.02);
    expect(hueGap(NAILS.warm.hex, '#F7C3A0')).toBeLessThan(6);
    expect(Math.abs(toHsl(NAILS.warm.hex)[2] - toHsl('#F7C3A0')[2])).toBeLessThan(0.03);
    expect(hueGap(NAILS.blush.hex, '#F6C9D3')).toBeLessThan(3);
    expect(Math.abs(toHsl(NAILS.blush.hex)[2] - toHsl('#F6C9D3')[2])).toBeLessThan(0.02);
    // Words on the page read in cream, as the mockup's do.
    expect(NAILS.ink).toBe(NAILS.light.hex);
    // Five different colours.
    expect(new Set(NAILS.five.map(s => s.hex)).size).toBe(5);
  });

  it('puts their card colour where its lightness fits: pale, mid-tone or dark', () => {
    expect(brandBoardColours('#F2EEE6', '#FFFFFF', '#ECA3C0').light.hex).toBe('#FFFFFF');
    expect(brandBoardColours('#F2EEE6', '#C9A27E', '#ECA3C0').warm.hex).toBe('#C9A27E');
    expect(brandBoardColours('#111111', '#1E1A18', '#ECA3C0').deep.hex).toBe('#1E1A18');
  });

  it('changes with their colours, so every artist\'s board is their own', () => {
    const lashes = brandBoardColours('#F2EEE6', '#FFFFFF', '#ECA3C0');
    expect(lashes.five.map(s => s.hex)).not.toEqual(NAILS.five.map(s => s.hex));
    expect(hueGap(lashes.blush.hex, '#ECA3C0')).toBeLessThan(3);
  });

  it('keeps every word readable at 4.5:1, on light and dark pages and any accent', () => {
    const sets: [string, string, string][] = [
      [BRAND_BOARD_PAGE, BRAND_BOARD_CARD, BRAND_BOARD_ACCENT],
      ['#F2EEE6', '#FFFFFF', '#ECA3C0'],
      ['#111111', '#1E1A18', '#5FE1E8'],
      ['#FFFFFF', '#F5F5F5', '#000000'],
      ['#000000', '#222222', '#FFFFFF'],
      ['#8A8A8A', '#9A9A9A', '#7F7F7F'],
      ['#E6CDD3', '#FBF3E6', '#8A3355'],
    ];
    for (const [page, card, accent] of sets) {
      const c = brandBoardColours(page, card, accent);
      expect(contrastRatio(c.ink, c.page)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.soft, c.page)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.label, c.page)).toBeGreaterThanOrEqual(4.5);
      for (const swatch of c.five) expect(contrastRatio(swatch.ink, swatch.hex)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('falls back to the mockup\'s colours for anything that isn\'t a solid colour', () => {
    expect(brandBoardColours('rgba(0,0,0,0.5)', null, undefined).five.map(s => s.hex)).toEqual(NAILS.five.map(s => s.hex));
  });

  it('gives the policies the five in turn', () => {
    expect([0, 1, 2, 3, 4, 5].map(i => brandBoardPolicyTile(NAILS, i).hex)).toEqual([...NAILS.five.map(s => s.hex), NAILS.light.hex]);
  });

  it('sets each section on its tile, in the ink that reads there, and leaves the services, photos and policies on the page', () => {
    const page = palette();
    const about = pourPalette(page, 'about');
    expect(about.background).toBe(NAILS.warm.hex);
    expect(about.text).toBe(NAILS.warm.ink);
    expect(pourPalette(page, 'hours').background).toBe(NAILS.deep.hex);
    expect(pourPalette(page, 'reviews').background).toBe(NAILS.light.hex);
    // Those sit straight on the page, in the page's own ink (a pale card on a
    // dark page would otherwise leave them in dark words).
    for (const section of ['services', 'portfolio', 'policies'] as const) {
      const onPage = pourPalette(page, section);
      expect(onPage.background).toBe(page.background);
      expect(onPage.text).toBe(NAILS.ink);
    }
    const paleCard = palette({ themeCard: '#FBF1DE', text: '#26201E' });
    expect(contrastRatio(pourPalette(paleCard, 'services').text, BRAND_BOARD_PAGE)).toBeGreaterThanOrEqual(4.5);
  });

  it('takes the card colour they made over the theme\'s', () => {
    const own = palette({ roleCard: '#C9A27E' });
    expect(pourPalette(own, 'about').background).toBe('#C9A27E');
  });
});

describe('Brand board\'s lettering', () => {
  it('letters the name in their Business Name Font, or Shrikhand while it\'s on Classic', () => {
    expect(brandBoardFace(null)).toMatchObject({ key: 'shrikhand', name: 'Shrikhand' });
    expect(brandBoardFace('default')).toMatchObject({ key: 'shrikhand' });
    expect(brandBoardFace('great-vibes')).toMatchObject({ key: 'great-vibes', family: 'GreatVibes_400Regular', name: 'Great Vibes' });
    expect(brandBoardFace('not-a-font').key).toBe('shrikhand');
  });

  it('fits the name in the room, breaking only between words, a long single word getting smaller', () => {
    const face = brandBoardFace(null);
    const short = brandBoardNameFit('keke nails.', face, 310, 220);
    const long = brandBoardNameFit('Reeslashesstudiolondon', face, 310, 220);
    expect(long.lines).toEqual(['Reeslashesstudiolondon']);
    expect(long.size).toBeLessThan(short.size);
    const three = brandBoardNameFit('The Lash and Brow Room by Amara', face, 310, 220);
    expect(three.lines.join(' ')).toBe('The Lash and Brow Room by Amara');
    expect(three.lines.length).toBeGreaterThan(1);
    expect(three.lines.length).toBeLessThanOrEqual(3);
    // A script is fitted by its own widths, swashes and all.
    const script = brandBoardNameFit('Halo Lash & Brow', brandBoardFace('pinyon-script'), 310, 220);
    expect(script.size).toBeGreaterThan(14);
  });

  it('runs the name and area round the stamp a whole number of turns', () => {
    const ring = brandBoardRing('KEKE NAILS.', 'Stratford', 2 * Math.PI * 34);
    expect(ring.text.startsWith('KEKE NAILS. · STRATFORD · ')).toBe(true);
    // The name comes lettered as they picked (AA / Ab / aa); only the area is set in capitals here.
    expect(brandBoardRing('keke nails.', 'Stratford', 2 * Math.PI * 34).text.startsWith('keke nails. · STRATFORD · ')).toBe(true);
    expect(ring.letterSpacing).toBeGreaterThan(0);
    expect(brandBoardRing('A very long business name that goes on and on', 'Somewhere far away', 2 * Math.PI * 34).text.length).toBeGreaterThan(0);
    expect(boardInitial('  keke')).toBe('k');
  });
});

describe('Brand board\'s top', () => {
  const props = {
    name: 'keke nails.', ringName: 'KEKE NAILS.', kicker: 'GEL · BIAB', location: 'Stratford', accent: BRAND_BOARD_ACCENT,
    page: BRAND_BOARD_PAGE, card: BRAND_BOARD_CARD, photoUri: null, portraitUri: null, tick: null, details: null,
  };

  it('shows the name, what they do and where, their five hex codes, the font\'s name and Book', () => {
    const onBookNow = jest.fn();
    const page = render(<BrandBoardHero {...props} hasLogo={false} logo={() => null} onBookNow={onBookNow} />);
    expect(page.getByLabelText('keke nails.')).toBeTruthy();
    expect(page.getByText('GEL · BIAB · STRATFORD')).toBeTruthy();
    for (const swatch of NAILS.five) expect(page.getByText(swatch.hex)).toBeTruthy();
    expect(page.getByText('Shrikhand')).toBeTruthy();
    expect(page.getByText('Aa')).toBeTruthy();
    fireEvent.press(page.getByLabelText('Book now. Go to services'));
    expect(onBookNow).toHaveBeenCalled();
  });

  it('shows their logo when they have one, else their initial; no Book on a link-only page', () => {
    const logo = jest.fn((size: number) => <Text>{`logo ${size}`}</Text>);
    const withLogo = render(<BrandBoardHero {...props} hasLogo logo={logo} />);
    expect(withLogo.queryByLabelText('Book now. Go to services')).toBeNull();
    expect(logo).toHaveBeenCalled();
    const noLogo = render(<BrandBoardHero {...props} hasLogo={false} logo={logo} pickedFont="great-vibes" />);
    expect(noLogo.getAllByText('k').length).toBeGreaterThan(0);
    expect(noLogo.getByText('Great Vibes')).toBeTruthy();
  });

  it('draws the policies as tiles in the five colours in turn', () => {
    const page = render(
      <BrandBoardPolicies
        colours={NAILS}
        rows={[{ label: 'Deposit', value: '£10 to book' }, { label: 'Late', value: 'After 10 minutes' }]}
      />,
    );
    expect(page.getByText('DEPOSIT')).toBeTruthy();
    expect(page.getByText('£10 to book')).toBeTruthy();
  });
});
