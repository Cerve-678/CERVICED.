import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, pourBandStyle, pourPalette, onBillboardBand, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  BILLBOARD_HEAVY, BillboardAbout, BillboardCards, BillboardCircles, BillboardConnect, BillboardHero, BillboardTabs, BillboardTitle,
  billboardCapsStep, billboardCardItems, billboardColours, billboardFigureWidth, billboardNameSize, billboardPosterTitle, billboardStripWords, billboardSubtitle,
} from '../features/providers/heroes/BillboardHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { HERO_TOP_PADDING, heroTopPadding } from '../features/providers/page/heroTopPadding';

const STONE = billboardColours('#2B2A28', '#F1F0EC');
const palette = (overrides: Partial<PageStylePalette> = {}): PageStylePalette => ({
  text: '#2B2A28', sub: '#5E5C57', border: '#D3D0CA', separator: '#D3D0CA',
  background: '#F1F0EC', cardBackground: '#FFFFFF', accent: '#2B2A28',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('billboard'),
  ...overrides,
});

describe('Billboard (owner, 2026-12-22, after the musebylove Acuity booking page; "build")', () => {
  it('has its own top, titles, policies, service list and photos, used by no other fixed style', () => {
    const style = getPageStyle('billboard');
    const own = { hero: 'billboardTop', heading: 'billboardCaps', policies: 'billboardCircles', serviceLayout: 'billboardList', photoLayout: 'billboardTrio' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'billboard')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.billboardPage).map(s => s.key)).toEqual(['billboard']);
    expect(policiesBringOwnSurface(style)).toBe(true);
    // The square BOOK of the page it's after; its own Stay connected card, not Collage's tiles.
    expect(style.buttonShape).toBe('square');
    expect(style.pairedHoursContact).toBeFalsy();
  });

  it('opens in the off-white and near-black ink of the page it is after', () => {
    expect(getPageStyle('billboard').ownColours).toEqual({ backdrop: '#F1F0EC', card: '#FFFFFF', accent: '#2B2A28', sheet: '#F1F0EC' });
    // The page's mid grey (#A3A29C), as near as its white capitals still read at 3:1.
    expect(STONE.band).toBe('#8f8e8c');
    expect(contrastRatio('#FFFFFF', STONE.band)).toBeGreaterThanOrEqual(3);
  });

  it('runs Meet your artist, the services, the photos, the policies, their own lists, then hours and contact', () => {
    expect(resolveBlockOrder(null, getPageStyle('billboard')).slice(0, 6)).toEqual(['about', 'services', 'photos', 'policies', 'ownSections', 'hoursContact']);
  });

  it('starts its strip clear of the back and share buttons', () => {
    expect(heroTopPadding('billboardTop', false, 110)).toBeGreaterThan(Math.max(110, HERO_TOP_PADDING));
  });

  it('keeps white capitals readable on the band and words on the pills, on a pale page, a dark one and in their colour', () => {
    for (const [accent, page] of [['#2B2A28', '#F1F0EC'], ['#EDEBE7', '#1C1B19'], ['#8A5A63', '#F5EFE6'], ['#F7E7A1', '#FFFFFF']]) {
      const colours = billboardColours(accent!, page!);
      expect(contrastRatio(colours.onBand, colours.band)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.body, colours.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onPill, colours.pill)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('fills the pills, circles and Stay connected card with their colour exactly as picked, even when it barely shows on the page', () => {
    // Owner, 2026-12-23: black on a wine page came out grey.
    const wine = billboardColours('#000000', '#5E0921');
    expect(wine.pill).toBe('#000000');
    expect(wine.onPill).toBe('#FFFFFF');
    expect(billboardColours('#F7E7A1', '#FFFFFF').pill).toBe('#F7E7A1');
  });

  it('sizes the name so its longest word fits whole in the wide capitals, never past 58 or under 16', () => {
    expect(billboardNameSize('GLAM BY NIA', 240)).toBe(64);
    const long = billboardNameSize('CRYZTALAMOR', 220);
    expect(long * 11 * 0.93).toBeLessThanOrEqual(220);
    expect(billboardNameSize('A'.repeat(60), 220)).toBe(16);
  });

  it('says on its foot strip when bookings open each month, and puts where and what they do under the name', () => {
    expect(billboardStripWords(15)).toBe('Bookings open every month on the 15th');
    expect(billboardStripWords(null)).toBe('');
    expect(billboardSubtitle('Hair', 'Leytonstone, London')).toBe('LEYTONSTONE, LONDON, HAIR');
    expect(billboardSubtitle('Hair', '')).toBe('HAIR');
    expect(billboardSubtitle('', '')).toBe('');
  });

  it('draws the top: the welcome strip, the name and what they do, no Book now, and the release day', () => {
    const { getByText, getByLabelText, queryByText } = render(
      <BillboardHero
        name="Glam by Nia" kicker="Makeup artist" location="Hackney, London" accent="#2B2A28" page="#F1F0EC"
        cutoutUri="https://example.com/nia.png" releaseDay={15}
        tick={null} details={null} pickedNameStyle={null}
      />,
    );
    expect(getByText('WELCOME TO MY BOOKING PAGE')).toBeTruthy();
    expect(getByText('BOOKINGS OPEN EVERY MONTH ON THE 15TH')).toBeTruthy();
    expect(getByText('HACKNEY, LONDON, MAKEUP ARTIST')).toBeTruthy();
    const name = getByText('GLAM BY NIA');
    expect(StyleSheet.flatten(name.props['style'])).toMatchObject({ fontFamily: BILLBOARD_HEAVY, color: '#2B2A28' }); // black, on the owner's word (2026-12-22)
    expect(getByLabelText('Photo of Glam by Nia')).toBeTruthy();
    expect(queryByText('BOOK NOW')).toBeNull();
  });

  it('gives the name the top to itself without a cut-out, never their photo (it is beside Meet your artist)', () => {
    const { queryByLabelText } = render(
      <BillboardHero
        name="Nia" kicker="" location="" accent="#2B2A28" page="#F1F0EC"
        cutoutUri="https://example.com/nia.jpg" releaseDay={null}
        tick={null} details={null} pickedNameStyle={null}
      />,
    );
    expect(queryByLabelText('Photo of Nia')).toBeNull();
    const hero = readFileSync(join(__dirname, '../features/providers/ProfileHero.tsx'), 'utf8');
    const billboard = hero.slice(hero.indexOf('<BillboardHero'), hero.indexOf('/>', hero.indexOf('<BillboardHero')));
    expect(billboard).not.toContain('portraitUri');
  });

  it('puts "ALL ABOUT MY" over the policies\' title only, and keeps a renamed section\'s own name', () => {
    const { getByText, rerender, queryByText } = render(<BillboardTitle section="policies" custom={null} title="Policies" ink="#2B2A28" />);
    expect(getByText('ALL ABOUT MY')).toBeTruthy();
    expect(getByText('BOOKING POLICIES')).toBeTruthy();
    rerender(<BillboardTitle section="policies" custom="House rules" title="House rules" ink="#2B2A28" />);
    expect(queryByText('ALL ABOUT MY')).toBeNull();
    expect(getByText('HOUSE RULES')).toBeTruthy();
    rerender(<BillboardTitle section="contact" custom={null} title="Contact" ink="#2B2A28" />);
    expect(getByText('STAY CONNECTED WITH US')).toBeTruthy();
  });

  it('draws each policy under an ink circle, and the categories as pills that pick', () => {
    const { getByText, getAllByTestId, UNSAFE_getAllByType } = render(
      <>
        <BillboardCircles rows={[{ label: 'Deposits', value: '£30 to book.', icon: 'cash-outline' }]} colours={STONE} />
        <BillboardCards items={[{ title: 'Payment', body: 'Have your exact payment ready.' }, { title: 'Clean face', body: '' }]} colours={STONE} />
      </>,
    );
    expect(getByText('DEPOSITS')).toBeTruthy();
    expect(getAllByTestId('short-line-box')).toHaveLength(2);
    expect(getByText('PAYMENT')).toBeTruthy();
    expect(getByText('Have your exact payment ready.')).toBeTruthy();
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

  it('reads "Before your appointment" a line a card, "Title: words" putting the title on top', () => {
    expect(billboardCardItems('Prepare your skin: Exfoliate the night before\nPayment: Have it ready\n- Come prepared')).toEqual([
      { title: 'Prepare your skin', body: 'Exfoliate the night before' },
      { title: 'Payment', body: 'Have it ready' },
      { title: 'Come prepared', body: '' },
    ]);
    // A web address's colon isn't a title's.
    expect(billboardCardItems('Find us\nhttps://example.com/book')).toEqual([
      { title: 'Find us', body: '' },
      { title: 'https://example.com/book', body: '' },
    ]);
    // One line, or a long line with no title, shows as written.
    expect(billboardCardItems('Just the one line')).toBeNull();
    expect(billboardCardItems(`Short\n${'A long sentence with no title at all. '.repeat(3)}`)).toBeNull();
  });

  it('draws each service on one white panel under a fine rule', () => {
    expect(serviceCardSurface(getPageStyle('billboard'), { card: '#FFFFFF', accent: '#2B2A28', sheet: '#F1F0EC' })).toMatchObject({
      backgroundColor: '#FFFFFF', borderRadius: 0, borderBottomColor: STONE.rule, marginBottom: 0,
    });
  });

  it('draws Stay connected: its title, their ways in and hours on the dark card, and their cut-out three times only when there is one', () => {
    const onEmail = jest.fn();
    const ways = [{ key: 'email', label: 'Email', value: 'Send', onPress: onEmail }, { key: 'instagram', label: 'Instagram', value: '@nia ›' }];
    const hours = [{ key: 'Mon – Fri', label: 'Mon – Fri', value: '9:00 – 17:00' }];
    const page = render(<BillboardConnect ways={ways} hours={hours} cutoutUri="https://example.com/nia.png" title={null} colours={STONE} />);
    expect(page.getByText('STAY CONNECTED WITH US')).toBeTruthy();
    expect(page.getByText('INSTAGRAM')).toBeTruthy();
    expect(page.getByText('9:00 – 17:00')).toBeTruthy();
    fireEvent.press(page.getByText('Send'));
    expect(onEmail).toHaveBeenCalledTimes(1);
    expect(page.getByLabelText('Their photo')).toBeTruthy();
    const plain = render(<BillboardConnect ways={ways} hours={[]} cutoutUri="https://example.com/nia.jpg" title="Find me" colours={STONE} />);
    expect(plain.getByText('FIND ME')).toBeTruthy();
    expect(plain.queryByLabelText('Their photo')).toBeNull();
  });

  it('stands the cut-out as big as its shape allows, up to 48% of the width', () => {
    // A square cut-out (Glo Installs') on a 390 phone: 187 across, not the old 164.
    expect(billboardFigureWidth(390, 1547 / 1600)).toBe(187);
    // A tall one stands at the top's full height (292), as wide as that makes it.
    expect(billboardFigureWidth(390, 0.5)).toBe(146);
    // Never narrower than 144, and before it loads it takes its whole room.
    expect(billboardFigureWidth(390, 0.2)).toBe(144);
    expect(billboardFigureWidth(390, null)).toBe(187);
  });

  it('puts the About words under MEET YOUR ARTIST and the name, beside the photo', () => {
    const about = render(
      <BillboardAbout uri="https://example.com/nia.jpg" name="Nia" colours={STONE}>
        <Text>My words</Text>
      </BillboardAbout>,
    );
    const head = about.getByText('MEET YOUR ARTIST').parent?.parent;
    expect(head).toBeTruthy();
    expect(about.getByText('My words')).toBeTruthy();
    const words = JSON.stringify(about.toJSON());
    expect(words.indexOf('MEET YOUR ARTIST')).toBeLessThan(words.indexOf('My words'));
  });

  it('slides the menu pills sideways rather than wrapping them', () => {
    const src = readFileSync(join(__dirname, '../features/providers/heroes/BillboardHero.tsx'), 'utf8');
    expect(src).toMatch(/<ScrollView\s+horizontal/);
  });

  it('keeps the photo row from stretching its tiles, which a phone draws flat', () => {
    const src = readFileSync(join(__dirname, '../features/providers/ProviderProfileSections.tsx'), 'utf8');
    expect(src).toMatch(/trioGrid: \{[^}]*alignItems: "flex-start"/);
    const services = readFileSync(join(__dirname, '../features/providers/page/ProviderPageServices.tsx'), 'utf8');
    expect(services).toMatch(/billboardPosterRow: \{[^}]*alignItems: "center"/);
  });

  it('lets a Billboard page add its cut-out on Branding', () => {
    const src = readFileSync(join(__dirname, '../screens/provider/BrandingScreen.tsx'), 'utf8');
    expect(src).toMatch(/liveStyle\.hero === 'billboardTop' \? \(/);
    expect(src).toMatch(/Billboard stands you beside your name/);
  });

  it('steps a short title\'s capitals in from its script word, and only nudges a long one so it keeps its line (owner, 2026-12-23/24)', () => {
    expect(billboardCapsStep('SOFT GLAM')).toEqual({ marginLeft: 44, marginRight: 0, textAlign: 'left' });
    expect(billboardCapsStep('TWELVE CHARS')).toEqual({ marginLeft: 44, marginRight: 0, textAlign: 'left' });
    // The nudge gives back what it takes, so the line is as wide as before.
    expect(billboardCapsStep('VOLUME FULL SET')).toEqual({ marginLeft: 10, marginRight: -10, textAlign: 'left' });
    // The page and Branding's Preview both step them this way.
    for (const file of ['page/ProviderPageServices.tsx', 'ProfileStylePreview.tsx']) {
      const source = readFileSync(join(__dirname, '../features/providers', file), 'utf8');
      expect(source).toContain('billboardCapsStep(title.caps)');
    }
  });

  it('titles a service poster with its first word in a script over the rest in capitals', () => {
    expect(billboardPosterTitle('Signature Soft Glam')).toEqual({ script: 'Signature', caps: 'SOFT GLAM' });
    expect(billboardPosterTitle('Retwist')).toEqual({ script: '', caps: 'RETWIST' });
    expect(billboardPosterTitle('  ')).toEqual({ script: '', caps: '' });
  });
});
