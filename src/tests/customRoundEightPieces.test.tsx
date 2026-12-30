// Owner, 2026-12-30: "add the colour way of [Teahouse]. add its cards designs
// to custom. add brand board service section and policy section add salon
// service section from salon as well. then remove salon [Teahouse] and brand
// board from templates". The three round-eight page styles are gone; their
// services and policies live on as Custom picks, and Teahouse's colours as a
// colour set. These checks carry over the ones from the three style tests
// that still apply to what was kept.
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import {
  CUSTOM_POLICY_LAYOUTS, CUSTOM_SERVICE_LAYOUTS, DEFAULT_CUSTOM_CHOICES, customPageStyle, encodeCustomChoices, parseCustomChoices, withPart,
} from '../constants/customPageStyle';
import { PAGE_STYLES, getPageStyle, type PageStyle } from '../constants/pageStyles';
import {
  NEUTRAL_CARD, PROVIDER_THEMES, SHEET_OPTIONS, contrastRatio, isDarkColor, parseThemeKey, resolveProviderTheme, toHsl,
} from '../constants/providerThemes';
import { boxesServices, pourBandStyle, pourPalette, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { BrandBoardPolicies, brandBoardFace } from '../features/providers/heroes/BrandBoardHero';
import { BRAND_BOARD_ACCENT, BRAND_BOARD_CARD, BRAND_BOARD_PAGE, brandBoardColours, brandBoardPolicyTile } from '../features/providers/heroes/brandBoardColours';
import { SALON_CARD_COUNT, SalonServices, salonColours, type SalonServiceItem } from '../features/providers/heroes/SalonHero';
import { TeahousePolicies, teahouseColours, teahousePolicyBox } from '../features/providers/heroes/TeahouseHero';

jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('expo-image', () => ({ Image: 'Image' }));

const custom = (part: 'services' | 'policies', value: string): PageStyle =>
  customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, part, value));

const palette = (pageStyle: PageStyle, background: string, accent: string, extra: Partial<PageStylePalette> = {}): PageStylePalette => ({
  text: '#26201E', sub: '#655A57', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent, accentFill: accent,
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle,
  ...extra,
}) as PageStylePalette;

describe('Brand board, Teahouse and Salon are no longer page styles', () => {
  it('drops them from the styles to pick', () => {
    const keys = PAGE_STYLES.map(style => style.key as string);
    for (const key of ['brandBoard', 'teahouse', 'salon']) expect(keys).not.toContain(key);
  });

  it('draws a page saved on one of them as Classic', () => {
    for (const key of ['brandBoard', 'teahouse', 'salon']) {
      expect(getPageStyle(key).key).toBe('classic');
      expect(parseThemeKey(`cashmerevelvet|#F3ECE2|sheen|rounded|${key}`).pageStyle).toBe('classic');
    }
  });
});

describe('Custom keeps their services and policies', () => {
  it('offers Board Rows, Tagged Cards and Panel Rows as services, Colour Tiles and Mint Rows as policies', () => {
    const services = CUSTOM_SERVICE_LAYOUTS.map(option => option.key as string);
    expect(services).toEqual(expect.arrayContaining(['boardRows', 'taggedCards', 'panelRows']));
    const policies = CUSTOM_POLICY_LAYOUTS.map(option => option.key as string);
    expect(policies).toEqual(expect.arrayContaining(['colourTiles', 'mintRows']));
  });

  it('switches on each style\'s own layout and Book', () => {
    expect(custom('services', 'boardRows')).toMatchObject({ serviceLayout: 'brandRows', buttonShape: 'brandArrow' });
    expect(custom('services', 'taggedCards')).toMatchObject({ serviceLayout: 'salonCards', buttonShape: 'outline' });
    expect(custom('services', 'panelRows')).toMatchObject({ serviceLayout: 'teahouseRows', buttonShape: 'teahouseRow' });
    expect(custom('policies', 'colourTiles').policies).toBe('brandTiles');
    expect(custom('policies', 'mintRows').policies).toBe('teahouseRows');
  });

  it('keeps the picks through a save and reload', () => {
    const choices = withPart(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'taggedCards'), 'policies', 'mintRows');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toMatchObject({ services: 'taggedCards', policies: 'mintRows' });
  });
});

describe('Board Rows (from Brand board)', () => {
  const style = custom('services', 'boardRows');

  it('frames the services in their outlined tile', () => {
    expect(boxesServices(style)).toBe(true);
    expect(boxesServices(custom('services', 'list'))).toBe(false);
  });

  it('writes the services in the page\'s own ink, even with a pale card on a dark page', () => {
    const page = palette(style, BRAND_BOARD_PAGE, BRAND_BOARD_ACCENT, { themeCard: '#FBF1DE' });
    const services = pourPalette(page, 'services');
    expect(services.background).toBe(BRAND_BOARD_PAGE);
    expect(contrastRatio(services.text, BRAND_BOARD_PAGE)).toBeGreaterThanOrEqual(4.5);
    expect(pourPalette(page, 'about')).toBe(page);
  });

  it('letters each name in their Business Name Font, or Shrikhand while it\'s on Classic', () => {
    expect(brandBoardFace(null).key).toBe('shrikhand');
    expect(brandBoardFace('default').key).toBe('shrikhand');
    expect(brandBoardFace('great-vibes')).toEqual({ key: 'great-vibes', family: 'GreatVibes_400Regular' });
    expect(brandBoardFace('not-a-font').key).toBe('shrikhand');
  });
});

describe('Colour Tiles (from Brand board): five colours made from theirs', () => {
  const NAILS = brandBoardColours(BRAND_BOARD_PAGE, BRAND_BOARD_CARD, BRAND_BOARD_ACCENT);
  const hueGap = (a: string, b: string) => {
    const d = Math.abs(toHsl(a)[0] - toHsl(b)[0]) * 360;
    return Math.min(d, 360 - d);
  };

  it('works five different colours out of theirs, keeping their accent and card as they are', () => {
    expect(new Set(NAILS.five.map(s => s.hex)).size).toBe(5);
    expect(NAILS.accent.hex).toBe('#C8173E');
    expect(NAILS.deep.hex).toBe('#4A0A18');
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
    ];
    for (const [page, card, accent] of sets) {
      const c = brandBoardColours(page, card, accent);
      expect(contrastRatio(c.ink, c.page)).toBeGreaterThanOrEqual(4.5);
      for (const swatch of c.five) expect(contrastRatio(swatch.ink, swatch.hex)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives the policies the five in turn', () => {
    expect([0, 1, 2, 3, 4, 5].map(i => brandBoardPolicyTile(NAILS, i).hex)).toEqual([...NAILS.five.map(s => s.hex), NAILS.light.hex]);
    const page = render(
      <BrandBoardPolicies colours={NAILS} rows={[{ label: 'Deposit', value: '£10 to book' }, { label: 'Late', value: 'After 10 minutes' }]} />,
    );
    expect(page.getByText('DEPOSIT')).toBeTruthy();
    expect(page.getByText('£10 to book')).toBeTruthy();
  });
});

describe('Tagged Cards (from Salon)', () => {
  const style = custom('services', 'taggedCards');
  const WHITE = salonColours('#A8332B', '#FFFFFF');
  const item = (name: string, extra: Partial<SalonServiceItem> = {}): SalonServiceItem => ({
    key: name, name, tag: 'Hair', meta: '2h · £85', price: '£85', photo: null, bookLabel: `Book ${name}, £85`, ...extra,
  });

  it('puts the services on a nude band the page\'s width, and nothing else', () => {
    const page = palette(style, '#FFFFFF', '#A8332B');
    const services = pourPalette(page, 'services');
    expect(services.background).toBe(WHITE.band);
    expect(pourBandStyle(services)).toMatchObject({ backgroundColor: WHITE.band, marginHorizontal: -20 });
    expect(pourPalette(page, 'policies')).toBe(page);
    expect(pourBandStyle(pourPalette(page, 'portfolio'))).toBeNull();
  });

  it('draws the band in their Card colour when they make their own colours', () => {
    const own = pourPalette(palette(style, '#FFFFFF', '#A8332B', { roleCard: '#E8DCCB' }), 'services');
    expect(own.background).toBe('#E8DCCB');
  });

  it('keeps every word readable on white, on a dark page and on a mid-tone', () => {
    for (const colours of [WHITE, salonColours('#D8C3AE', '#1C1715'), salonColours('#F0E6DA', '#B89A84'), salonColours('#A8332B', '#FFFFFF', '#3E2A1F')]) {
      expect(contrastRatio(colours.bandInk, colours.band)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.bandSoft, colours.band)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.bandScript, colours.band)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.arrow, colours.card)).toBeGreaterThanOrEqual(3);
      for (const tone of colours.tones) expect(contrastRatio(tone.tagInk, tone.tag)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('draws the first three as cards and the rest under "The rest of the menu"', () => {
    const items = ['Silk press', 'Knotless braids', 'Copper gloss', 'Wash & blow-dry', 'Cornrows'].map(name => item(name));
    const page = render(<SalonServices items={items} colours={WHITE} />);
    expect(SALON_CARD_COUNT).toBe(3);
    expect(page.getByText('The rest of the menu')).toBeTruthy();
    expect(page.getAllByText('Hair')).toHaveLength(3);
    expect(page.getByText('Cornrows')).toBeTruthy();
    const few = render(<SalonServices items={[item('Silk press')]} colours={WHITE} />);
    expect(few.queryByText('The rest of the menu')).toBeNull();
  });

  it('books a card or a row on a tap, and a waitlist line does its own thing', () => {
    const onBook = jest.fn();
    const onRowBook = jest.fn();
    const onJoin = jest.fn();
    const items = [
      item('Silk press', { onBook }),
      item('Braids', { note: { text: 'Join waitlist', onPress: onJoin } }),
      item('Gloss'),
      item('Cornrows', { onBook: onRowBook }),
    ];
    const page = render(<SalonServices items={items} colours={WHITE} />);
    fireEvent.press(page.getByLabelText('Book Silk press, £85'));
    expect(onBook).toHaveBeenCalled();
    fireEvent.press(page.getByLabelText('Book Cornrows, £85'));
    expect(onRowBook).toHaveBeenCalled();
    fireEvent.press(page.getByText('Join waitlist'));
    expect(onJoin).toHaveBeenCalled();
    expect(page.queryByLabelText('Book Gloss, £85')).toBeNull();
  });
});

describe('Panel Rows and Mint Rows (from Teahouse)', () => {
  const style = custom('services', 'panelRows');

  it('puts the services on the brown panel, a step in from the page, and nothing else', () => {
    const page = palette(style, '#231509', '#E7C4C5');
    const services = pourPalette(page, 'services');
    expect(services.background).toBe('#482B2B');
    expect(pourBandStyle(services)).toMatchObject({ backgroundColor: '#482B2B' });
    expect(pourBandStyle(services)?.marginHorizontal).toBeUndefined();
    expect(pourPalette(page, 'about')).toBe(page);
    expect(pourBandStyle(pourPalette(page, 'policies'))).toBeNull();
  });

  it('draws the panel in their Card colour when they make their own colours', () => {
    expect(pourPalette(palette(style, '#F4EFE9', '#8A3355', { roleCard: '#2F3A4A' }), 'services').background).toBe('#2F3A4A');
  });

  it('keeps the names, lengths and prices readable on the panel, light or dark', () => {
    for (const [accent, page] of [['#E7C4C5', '#231509'], ['#000000', '#FFFFFF'], ['#FFD400', '#FFFFFF'], ['#8A3355', '#F4EFE9'], ['#1B6B5A', '#0B0B0B']] as const) {
      const c = teahouseColours(accent, page);
      for (const word of [c.onPanel.name, c.onPanel.sub, c.onPanel.price]) expect(contrastRatio(word, c.panel)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.onMint, c.mint)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('lays the policies as mint rows, the name in a column of its own', () => {
    const rows = render(<TeahousePolicies rows={[{ label: 'Deposit', value: '£10 to book, off the total on the day.' }]} box={teahousePolicyBox(teahouseColours('#E7C4C5', '#231509'))} />);
    expect(rows.getByText('deposit')).toBeTruthy();
    expect(rows.getByText('£10 to book, off the total on the day.')).toBeTruthy();
  });
});

describe('The Teahouse colour set', () => {
  const theme = PROVIDER_THEMES.find(t => t.key === 'teahouse')!;

  it('sits first in After Dark: near-black brown into the brown panel, brown cards, a soft pink and a brown content area', () => {
    expect(theme.name).toBe('Teahouse');
    expect(theme.collection).toBe('afterdark');
    expect(PROVIDER_THEMES.find(t => t.collection === 'afterdark')?.key).toBe('teahouse');
    expect(theme.tokens.gradient).toEqual(['#231509', '#482B2B']);
    expect(theme.tokens.card).toBe('#482B2B');
    expect(resolveProviderTheme('teahouse').accent).toBe('#E7C4C5');
    expect(theme.suggestedSheet).toBe('brown');
  });

  it('reads on its own card, content area and hero', () => {
    const sheet = SHEET_OPTIONS.find(o => o.key === theme.suggestedSheet)!.color;
    expect(contrastRatio(theme.tokens.accent, theme.tokens.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.tokens.accent, sheet)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.tokens.text, theme.tokens.card)).toBeGreaterThanOrEqual(4.5);
    for (const stop of theme.tokens.gradient) expect(contrastRatio('#FFFFFF', stop)).toBeGreaterThanOrEqual(4.5);
    expect(isDarkColor(theme.tokens.card)).toBe(true);
    // Every other set still keeps the shared pale card.
    expect(PROVIDER_THEMES.filter(t => t.collection !== 'classics' && t.key !== 'teahouse').every(t => t.tokens.card === NEUTRAL_CARD)).toBe(true);
  });
});

// Owner, 2026-12-30: "panel backdrop and or text colour isnt adapt properly",
// "from category tags in tagged cards". The tags kept the Salon reference's
// fixed nude, taupe and copper whatever colours the page was in; and the
// Panel Rows panel went a flat dark grey on any light page, with the
// section's own words left dark on it.
describe('Tagged Cards and Panel Rows follow their colours', () => {
  const { DEFAULT_POLICY_PICTURE_LOOK } = jest.requireActual('../constants/pageStyles');
  const { DEFAULT_CARD_SHAPE, DEFAULT_HERO_FINISH, encodeThemeKey } = jest.requireActual('../constants/providerThemes');
  const { samplePageProvider } = jest.requireActual('../web/dev/samplePageProvider');
  const { buildProviderPagePalette } = jest.requireActual('../features/providers/page/providerPagePalette');

  const pageIn = (theme: string, sheet: string, services: string, surface = 'open') => {
    const provider = samplePageProvider('custom');
    const choices = withPart(withPart(DEFAULT_CUSTOM_CHOICES, 'services', services), 'surface', surface);
    return buildProviderPagePalette({
      ...provider,
      profileTheme: encodeThemeKey(theme, sheet, DEFAULT_HERO_FINISH, DEFAULT_CARD_SHAPE, 'custom', DEFAULT_POLICY_PICTURE_LOOK, choices),
    });
  };

  it('colours the tags from their own colour, one of them exactly as picked, each with words that read on it', () => {
    for (const [accent, page] of [['#1B6B5A', '#FFFFFF'], ['#E0458F', '#F8ECF0'], ['#E7C4C5', '#2B1A11'], ['#000000', '#FBF6EC']] as const) {
      const c = salonColours(accent, page);
      const tags = c.tones.map(tone => tone.tag);
      expect(tags).toContain(accent);
      expect(new Set(tags).size).toBe(3);
      for (const tone of c.tones) expect(contrastRatio(tone.tagInk, tone.tag)).toBeGreaterThanOrEqual(4.5);
    }
    // Not the same three for every artist.
    expect(salonColours('#1B6B5A', '#FFFFFF').tones.map(t => t.tag)).not.toEqual(salonColours('#E0458F', '#FFFFFF').tones.map(t => t.tag));
  });

  it('draws the Panel Rows panel in a tint of their colours on a light page, not grey, with every word on it readable', () => {
    for (const surface of ['open', 'cards']) {
      const palette = pageIn('blush', '#F8ECF0', 'panelRows', surface);
      const panel = pourPalette(palette.sectionPalette, 'services').background;
      expect(toHsl(panel)[1]).toBeGreaterThan(0.15);
      expect(contrastRatio(palette.SV.text, panel)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.SV.sub, panel)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('draws the panel in the Teahouse set\'s own brown card', () => {
    const palette = pageIn('teahouse', '#2B1A11', 'panelRows');
    expect(pourPalette(palette.sectionPalette, 'services').background).toBe('#482B2B');
  });
});
