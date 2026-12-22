import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, pourBandStyle, pourPalette, onBillboardBand, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  BILLBOARD_HEAVY, BillboardCards, BillboardCircles, BillboardHero, BillboardTabs, BillboardTitle,
  billboardColours, billboardNameSize, billboardStripWords,
} from '../features/providers/heroes/BillboardHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { HERO_TOP_PADDING, heroTopPadding } from '../features/providers/page/heroTopPadding';

const STONE = billboardColours('#2B2A28', '#ECEAE6');
const palette = (overrides: Partial<PageStylePalette> = {}): PageStylePalette => ({
  text: '#2B2A28', sub: '#5E5C57', border: '#D3D0CA', separator: '#D3D0CA',
  background: '#ECEAE6', cardBackground: '#FFFFFF', accent: '#2B2A28',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('billboard'),
  ...overrides,
});

describe('Billboard (owner, 2026-12-22, after the musebylove Acuity booking page; "build")', () => {
  it('has its own top, titles and policies, used by no other fixed style', () => {
    const style = getPageStyle('billboard');
    const own = { hero: 'billboardTop', heading: 'billboardCaps', policies: 'billboardCircles' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'billboard')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.billboardPage).map(s => s.key)).toEqual(['billboard']);
    expect(policiesBringOwnSurface(style)).toBe(true);
    // Reel's rows and outlined Book, Collage's ink tiles for hours and contact.
    expect(style).toMatchObject({ serviceLayout: 'reelRows', buttonShape: 'reelPill', pairedHoursContact: true, shortLineBoxes: true });
  });

  it('opens in the stone and near-black ink of the page it is after', () => {
    expect(getPageStyle('billboard').ownColours).toEqual({ backdrop: '#ECEAE6', card: '#FFFFFF', accent: '#2B2A28', sheet: '#ECEAE6' });
    // The canvas's warm grey (#77756F), as near as white on it still reads at 4.5:1.
    expect(STONE.band).toBe('#767572');
  });

  it('runs Meet your artist, the services, the photos, the policies, their own lists, then hours and contact', () => {
    expect(resolveBlockOrder(null, getPageStyle('billboard')).slice(0, 6)).toEqual(['about', 'services', 'photos', 'policies', 'ownSections', 'hoursContact']);
  });

  it('starts its strip clear of the back and share buttons', () => {
    expect(heroTopPadding('billboardTop', false, 110)).toBeGreaterThan(Math.max(110, HERO_TOP_PADDING));
  });

  it('keeps white words readable on the band and the pills, on a pale page, a dark one and in their colour', () => {
    for (const [accent, page] of [['#2B2A28', '#ECEAE6'], ['#EDEBE7', '#1C1B19'], ['#8A5A63', '#F5EFE6'], ['#F7E7A1', '#FFFFFF']]) {
      const colours = billboardColours(accent!, page!);
      expect(contrastRatio(colours.onBand, colours.band)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onPill, colours.pill)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.pill, colours.ground)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('sizes the name so its longest word fits whole, never past 66 or under 16', () => {
    expect(billboardNameSize('GLAM BY NIA', 220)).toBe(66);
    const long = billboardNameSize('MAKEUPBYCRYZTALAMOR', 220);
    expect(long * 19 * 0.66).toBeLessThanOrEqual(220);
    expect(billboardNameSize('A'.repeat(60), 220)).toBe(16);
  });

  it('says on its foot strip when bookings open each month, or else what they do and where', () => {
    expect(billboardStripWords(15, 'Makeup artist', 'Hackney')).toBe('Bookings open every month on the 15th');
    expect(billboardStripWords(null, 'Makeup artist', 'Hackney')).toBe('Makeup artist · Hackney');
    expect(billboardStripWords(undefined, '', '')).toBe('');
  });

  it('draws the top: the welcome strip, the name, Book now, and the release day', () => {
    const onBookNow = jest.fn();
    const { getByText, getByLabelText, queryByText } = render(
      <BillboardHero
        name="Glam by Nia" kicker="Makeup artist" location="Hackney, London" accent="#2B2A28" page="#ECEAE6"
        cutoutUri="https://example.com/nia.png" portraitUri={null} releaseDay={15}
        onBookNow={onBookNow} tick={null} details={null} pickedNameStyle={null}
      />,
    );
    expect(getByText('WELCOME TO MY BOOKING PAGE')).toBeTruthy();
    expect(getByText('BOOKINGS OPEN EVERY MONTH ON THE 15TH')).toBeTruthy();
    const name = getByText('GLAM BY NIA');
    expect(StyleSheet.flatten(name.props['style'])).toMatchObject({ fontFamily: BILLBOARD_HEAVY, color: '#FFFFFF' });
    expect(getByLabelText('Photo of Glam by Nia')).toBeTruthy();
    fireEvent.press(getByText('BOOK NOW'));
    expect(onBookNow).toHaveBeenCalledTimes(1);
    expect(queryByText('MAKEUP ARTIST · HACKNEY, LONDON')).toBeNull();
  });

  it('leaves Book now off a page that cannot be booked, and stands their photo in an arch when there is no cut-out', () => {
    const { queryByText, getByLabelText } = render(
      <BillboardHero
        name="Nia" kicker="" location="" accent="#2B2A28" page="#ECEAE6"
        cutoutUri="https://example.com/nia.jpg" portraitUri="https://example.com/portrait.jpg" releaseDay={null}
        tick={null} details={null} pickedNameStyle={null}
      />,
    );
    expect(queryByText('BOOK NOW')).toBeNull();
    const photo = StyleSheet.flatten(getByLabelText('Photo of Nia').props['style']);
    expect(photo.borderTopLeftRadius).toBe(75);
  });

  it('puts "ALL ABOUT MY" over the policies\' title only, and keeps a renamed section\'s own name', () => {
    const { getByText, rerender, queryByText } = render(<BillboardTitle section="policies" custom={null} title="Policies" ink="#2B2A28" />);
    expect(getByText('ALL ABOUT MY')).toBeTruthy();
    expect(getByText('BOOKING POLICIES')).toBeTruthy();
    rerender(<BillboardTitle section="policies" custom="House rules" title="House rules" ink="#2B2A28" />);
    expect(queryByText('ALL ABOUT MY')).toBeNull();
    expect(getByText('HOUSE RULES')).toBeTruthy();
    rerender(<BillboardTitle section="contact" custom={null} title="Contact" ink="#2B2A28" />);
    expect(getByText('STAY CONNECTED')).toBeTruthy();
  });

  it('draws each policy under an ink circle, and the categories as pills that pick', () => {
    const { getByText, getAllByTestId, UNSAFE_getAllByType } = render(
      <>
        <BillboardCircles rows={[{ label: 'Deposits', value: '£30 to book.', icon: 'cash-outline' }]} colours={STONE} />
        <BillboardCards items={['Clean face', 'Groomed brows']} colours={STONE} />
      </>,
    );
    expect(getByText('DEPOSITS')).toBeTruthy();
    expect(getAllByTestId('short-line-box')).toHaveLength(2);
    expect(UNSAFE_getAllByType(Text).length).toBeGreaterThan(0);

    const onSelect = jest.fn();
    const tabs = render(<BillboardTabs categories={['Soft glam', 'Bridal']} selected="Soft glam" onSelect={onSelect} colours={STONE} />);
    fireEvent.press(tabs.getByText('BRIDAL'));
    expect(onSelect).toHaveBeenCalledWith('Bridal');
    expect(tabs.getByRole('tab', { selected: true })).toBeTruthy();
  });

  it('puts the photos and "Before your appointment" on the grey band the page\'s width, and nothing else', () => {
    const base = palette();
    const photos = pourPalette(base, 'portfolio');
    expect(photos.background).toBe(STONE.band);
    expect(onBillboardBand(photos)).toBe(true);
    expect(pourBandStyle(photos)).toMatchObject({ backgroundColor: STONE.band, marginHorizontal: -20 });
    expect(contrastRatio(photos.text, photos.background)).toBeGreaterThanOrEqual(4.5);
    expect(pourPalette(base, 'keyInfo').background).toBe(STONE.band);
    // Make-your-own colours title the page in their accent; on the band the title stays white.
    expect(pourPalette(palette({ roleCard: '#FFFFFF' }), 'keyInfo').roleCard).toBeNull();
    for (const section of ['about', 'services', 'policies', 'hours', 'contact', 'faq'] as const) {
      expect(pourPalette(base, section)).toBe(base);
    }
    expect(pourBandStyle(base)).toBeNull();
  });
});
