import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit, heroPhotoSlotAspect } from '../constants/pageStyles';
import { APP_FONTS } from '../constants/appFonts';
import { contrastRatio } from '../constants/providerThemes';
import { NAME_FONT_METRICS } from '../features/providers/heroes/nameFontWidths';
import { policiesBringOwnSurface, pourBandStyle, pourPalette, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  TEAHOUSE_GROUND, TEAHOUSE_MINT, TEAHOUSE_PANEL, TEAHOUSE_PINK, TEAHOUSE_WHITE,
  TeahouseAbout, TeahouseFoot, TeahouseHero, TeahousePolicies, TeahouseTitle,
  teahouseColours, teahouseInitials, teahouseNameType, teahousePolicyBox, teahouseWidth,
} from '../features/providers/heroes/TeahouseHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

jest.mock('expo-image', () => ({ Image: 'Image' }));

const OWN = teahouseColours(TEAHOUSE_PINK, TEAHOUSE_GROUND);
const palette = (background = TEAHOUSE_GROUND, roleCard: string | null = null): PageStylePalette => ({
  text: '#FDFDFD', sub: '#D9C3C0', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: TEAHOUSE_PINK,
  blurTint: 'dark', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('teahouse'), roleCard,
}) as PageStylePalette;

describe('Teahouse (owner, 2026-12-30, round eight, after a brown and pink brand board)', () => {
  it('has its own top, titles, policies, services, Book and photos, used by no other fixed style', () => {
    const style = getPageStyle('teahouse');
    const own = { hero: 'teahouseTop', heading: 'teahouseLower', policies: 'teahouseRows', serviceLayout: 'teahouseRows', buttonShape: 'teahouseRow', photoLayout: 'teahouseTall' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'teahouse')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.name).toBe('Teahouse');
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.teahousePage).map(s => s.key)).toEqual(['teahouse']);
    // The wide photo, then three of the tiles.
    expect(heroPhotoPickLimit(style)).toBe(4);
    expect(heroPhotoSlotAspect('teahouseTop', 0, 4)).toBeCloseTo(350 / 250);
    expect(heroPhotoSlotAspect('teahouseTop', 2, 4)).toBe(1);
    expect(policiesBringOwnSurface(style)).toBe(true);
  });

  it('opens in the board\'s colours: near-black brown, the brown panel and soft pink', () => {
    expect(getPageStyle('teahouse').ownColours).toEqual({ backdrop: '#231509', card: '#482B2B', accent: '#E7C4C5', sheet: '#231509' });
  });

  it('shows all five of the board\'s colours as surfaces, each with words that read on it', () => {
    expect(OWN.panel).toBe(TEAHOUSE_PANEL);
    expect(OWN.pink).toBe(TEAHOUSE_PINK);
    expect(OWN.mint).toBe(TEAHOUSE_MINT);
    expect(OWN.white).toBe(TEAHOUSE_WHITE);
    expect(OWN.swatches).toEqual([TEAHOUSE_GROUND, TEAHOUSE_PANEL, TEAHOUSE_PINK, TEAHOUSE_MINT, TEAHOUSE_WHITE]);
    // The brown on the pink, as on the board.
    expect(OWN.onPink).toBe(TEAHOUSE_PANEL);
    expect(contrastRatio(OWN.onPink, OWN.pink)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(OWN.onMint, OWN.mint)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(OWN.onWhite, OWN.white)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(OWN.ink, OWN.ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(OWN.soft, OWN.ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(OWN.accent, OWN.ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(OWN.title, OWN.ground)).toBeGreaterThanOrEqual(3);
    for (const word of [OWN.onPanel.name, OWN.onPanel.sub, OWN.onPanel.price]) {
      expect(contrastRatio(word, OWN.panel)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps every word readable with their own colours, light or dark', () => {
    for (const [accent, page] of [['#000000', '#FFFFFF'], ['#FFD400', '#FFFFFF'], ['#8A3355', '#F4EFE9'], ['#E7C4C5', '#E7C4C5'], ['#1B6B5A', '#0B0B0B']] as const) {
      const c = teahouseColours(accent, page);
      // Book and the About panel are their colour exactly as picked.
      expect(c.pink).toBe(accent);
      expect(contrastRatio(c.onPink, c.pink)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.accent, c.ground)).toBeGreaterThanOrEqual(4.5);
      for (const word of [c.onPanel.name, c.onPanel.sub, c.onPanel.price]) expect(contrastRatio(word, c.panel)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('runs About, the services, the policies and the work, with the hours and contact last', () => {
    const order = resolveBlockOrder(null, getPageStyle('teahouse'));
    expect(order.slice(0, 4)).toEqual(['about', 'services', 'policies', 'photos']);
    expect(order[order.length - 1]).toBe('hoursContact');
  });

  it('puts the services on the brown panel, a step in from the page, and nothing else', () => {
    const page = palette();
    const services = pourPalette(page, 'services');
    expect(services.background).toBe(TEAHOUSE_PANEL);
    expect(pourBandStyle(services)).toMatchObject({ backgroundColor: TEAHOUSE_PANEL });
    // Inside the page's own sides, not out to the screen's edges.
    expect(pourBandStyle(services)?.marginHorizontal).toBeUndefined();
    expect(pourPalette(page, 'about')).toBe(page);
    expect(pourBandStyle(pourPalette(page, 'policies'))).toBeNull();
  });

  it('draws the panel and the policy rows in their Card colour when they make their own colours', () => {
    const own = palette('#F4EFE9', '#2F3A4A');
    expect(pourPalette(own, 'services').background).toBe('#2F3A4A');
    const policies = render(<TeahousePolicies rows={[{ label: 'Deposit', value: '£10 to book.' }]} box={{ card: '#2F3A4A', ink: '#FFFFFF', soft: '#FFFFFF' }} />);
    expect(policies.toJSON()).toBeTruthy();
  });

  it('measures the name in Kufam ExtraBold and fits it to the room, never breaking a word', () => {
    expect(APP_FONTS['Kufam-ExtraBold']).toBeDefined();
    expect(APP_FONTS['Kufam-Medium']).toBeDefined();
    expect(APP_FONTS['EncodeSans-Regular']).toBeDefined();
    expect(APP_FONTS['EncodeSans-Medium']).toBeDefined();
    expect(NAME_FONT_METRICS['Kufam-ExtraBold']).toBeDefined();
    expect(teahouseNameType('mira', 318, 74, 40)).toEqual({ lines: ['mira'], size: 74 });
    const long = teahouseNameType('the brow and tea house of clapton', 318, 74, 40);
    expect(long.lines.length).toBeGreaterThan(1);
    for (const line of long.lines) expect(teahouseWidth(line) * long.size).toBeLessThanOrEqual(318);
    expect(long.lines.join(' ')).toBe('the brow and tea house of clapton');
  });

  it('takes the first two letters of the name for the About, the first a capital', () => {
    expect(teahouseInitials('mira')).toBe('Mi');
    expect(teahouseInitials('MIRA BROWS')).toBe('Mi');
    expect(teahouseInitials('@ amara')).toBe('Am');
    expect(teahouseInitials('')).toBe('');
  });

  it('letters the top in lowercase with what they do and where in capitals, tiles, a pressed tile and the five swatches', () => {
    const top = render(
      <TeahouseHero
        name="Mira"
        phrase="Brows"
        location="Clapton"
        accent={TEAHOUSE_PINK}
        page={TEAHOUSE_GROUND}
        logo={() => null}
        photoUris={['a.jpg', 'b.jpg']}
        tick={null}
        details={null}
      />,
    );
    expect(top.getByLabelText('Mira')).toBeTruthy();
    expect(top.getAllByText('mira', { includeHiddenElements: true }).length).toBeGreaterThan(1);
    expect(top.getByText('BROWS · CLAPTON')).toBeTruthy();
    expect(top.getByTestId('teahouse-pressed', { includeHiddenElements: true })).toBeTruthy();
    expect(top.getByTestId('teahouse-swatches', { includeHiddenElements: true }).children).toHaveLength(5);
  });

  it('draws the picked name font in place of Kufam', () => {
    const top = render(
      <TeahouseHero pickedFont="syne" name="Mira" phrase="" location="" accent={TEAHOUSE_PINK} page={TEAHOUSE_GROUND} logo={() => null} photoUris={[]} tick={null} details={null} />,
    );
    const header = top.getByLabelText('Mira');
    const words = header.findAll(node => typeof node.props.style !== 'undefined' && node.type === 'Text');
    expect(JSON.stringify(words[0]?.props.style)).toContain('Syne_700Bold');
  });

  it('titles each section in lowercase, the provider\'s own name too', () => {
    const page = render(<TeahouseTitle section="portfolio" custom={null} title="Portfolio" colours={OWN} />);
    expect(page.getByText('recent work')).toBeTruthy();
    const own = render(<TeahouseTitle section="services" custom="The Menu" title="Services" colours={OWN} />);
    expect(own.getByText('the menu')).toBeTruthy();
  });

  it('sets the About beside their initials on their colour', () => {
    const about = render(<TeahouseAbout name="Mira" label="About" colours={OWN}>{null}</TeahouseAbout>);
    expect(about.getByText('Mi')).toBeTruthy();
    expect(about.getByText('ABOUT')).toBeTruthy();
  });

  it('lays the policies as mint rows, the name in a column of its own', () => {
    const rows = render(<TeahousePolicies rows={[{ label: 'Deposit', value: '£10 to book, off the total on the day.' }]} box={teahousePolicyBox(OWN)} />);
    expect(rows.getByText('deposit')).toBeTruthy();
    expect(rows.getByText('£10 to book, off the total on the day.')).toBeTruthy();
  });

  it('ends on "book with {name}", which goes to the services, and on nothing where nothing can be booked', () => {
    const onBook = jest.fn();
    const foot = render(<TeahouseFoot name="Mira" colours={OWN} onBook={onBook} />);
    fireEvent.press(foot.getByText('book with mira'));
    expect(onBook).toHaveBeenCalledTimes(1);
    const linkOnly = render(<TeahouseFoot name="Mira" colours={OWN} />);
    expect(linkOnly.toJSON()).toBeNull();
  });
});
