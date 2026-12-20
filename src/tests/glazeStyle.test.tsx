import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { APP_FONTS } from '../constants/appFonts';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import { styleBlockOrder } from '../features/providers/page/sectionOrder';
import { HERO_TOP_PADDING, heroTopPadding } from '../features/providers/page/heroTopPadding';
import {
  GLAZE_BOARD_LIMIT,
  GLAZE_ITALIC,
  GLAZE_LIGHT,
  GLAZE_MEDIUM,
  GLAZE_NAME,
  GLAZE_REGULAR,
  GLAZE_TITLES,
  GlazeAbout,
  GlazeBand,
  GlazeBoard,
  GlazeFoot,
  GlazeHero,
  GLAZE_WEB_TOP_WIDTH,
  GlazeMenuCard,
  GlazeTitle,
  GlazeWordmark,
  glazeColours,
  glazeCutout,
  glazeFirstName,
  glazeTagline,
} from '../features/providers/heroes/GlazeHero';
import { GLAZE_APP_SPACING, GLAZE_JOST_LINE, GLAZE_SPACING, GLAZE_WEB_SPACING, glazeLineWidth, glazeMenuWordType, glazeWordAscent, glazeWordHeight, glazeWordType } from '../features/providers/heroes/glazeType';
import { foldedDescription } from '../features/providers/page/ProviderPageServices';
import { glazeFeatured, glazeImageUri, glazeWhen } from '../features/providers/heroes/useGlazeNextFree';
import type { ProviderProfileService } from '../features/providers/profileTypes';

const service = (id: number, name: string, price: number, extra: Partial<ProviderProfileService> = {}): ProviderProfileService => ({
  id, dbId: `00000000-0000-4000-8000-00000000000${id}`, name, price, duration: '1 hr', description: '', image: null, ...extra,
});

const PAIRS: [string, string][] = [
  ['#6E1F3F', '#F6DDE3'], // its own colours
  ['#8E5D66', '#FFFFFF'],
  ['#E8CBCF', '#FFFFFF'], // a pale accent on white
  ['#FFFFFF', '#FFFFFF'],
  ['#C2185B', '#141210'], // a dark page
  ['#000000', '#000000'],
  ['#3E2B23', '#F6F1EC'],
];

describe('Glaze (owner, 2026-12-17, after a pink haircare shop page)', () => {
  it('has its own top, titles, rows, rail, moodboard and button, used by no other fixed style', () => {
    const glaze = getPageStyle('glaze');
    const own = { hero: 'glazeTop', heading: 'glazeTitle', policies: 'glazeRows', serviceLayout: 'glazeRail', buttonShape: 'glazePlus', photoLayout: 'glazeBoard' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(glaze[part as keyof typeof glaze]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'glaze')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(glaze.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.glazePage).map(s => s.key)).toEqual(['glaze']);
    // No photo goes over the name: the top takes their cut-out, not a picked photo.
    expect(heroPhotoPickLimit(glaze)).toBe(0);
    expect(policiesBringOwnSurface(glaze)).toBe(true);
    expect(serviceCardSurface(glaze, { card: '#FCF1F3', accent: '#6E1F3F', sheet: '#F6DDE3' })).toMatchObject({ backgroundColor: '#FFFFFF', borderRadius: 18 });
  });

  it('opens in its own pinks with a deep berry ink', () => {
    expect(getPageStyle('glaze').ownColours).toEqual({ backdrop: '#F6DDE3', card: '#FCF1F3', accent: '#6E1F3F', sheet: '#F6DDE3' });
  });

  it('runs as the mockup: the menu, About, the moodboard, the reviews, the policies, and the foot last', () => {
    const order = styleBlockOrder(getPageStyle('glaze'));
    expect(order.slice(0, 5)).toEqual(['services', 'about', 'photos', 'reviews', 'policies']);
    expect(order[order.length - 1]).toBe('hoursContact');
    expect(new Set(order).size).toBe(order.length);
  });

  it('starts its wordmark clear of the back and share buttons', () => {
    expect(heroTopPadding('glazeTop', true, 120)).toBeGreaterThan(HERO_TOP_PADDING);
    expect(heroTopPadding('glazeTop', true, undefined)).toBe(HERO_TOP_PADDING);
  });

  it('has every face it sets loaded in the app and on the web', () => {
    for (const face of [GLAZE_NAME, GLAZE_LIGHT, GLAZE_ITALIC, GLAZE_REGULAR, GLAZE_MEDIUM]) {
      expect(APP_FONTS).toHaveProperty(face);
    }
  });

  it('keeps every word readable on every surface, light page or dark', () => {
    for (const [accent, page] of PAIRS) {
      const c = glazeColours(accent, page);
      for (const ground of [c.card, c.tile, c.white]) {
        expect(contrastRatio(c.ink, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(c.soft, ground)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(c.faint, c.card)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c.onStrong, c.strong)).toBeGreaterThanOrEqual(4.5);
      // The cards are a step from the page, so they read as cards.
      expect(c.card).not.toBe(page);
      expect(c.tile).not.toBe(page);
    }
  });

  it('in the app sits 2 under the full fit and holds 11 letters on a line, the rest going under', () => {
    // jest runs as the app. iPhone 17: 402 wide, the name 12 in from each side.
    expect(GLAZE_SPACING).toBe(GLAZE_APP_SPACING);
    expect(GLAZE_APP_SPACING.tracking).toBe(-0.045);
    const width = 402 - 12;
    const max = (402 * 168) / 390;
    const ree = glazeWordType('reeslashess', width, max);
    expect(ree.lines).toEqual(['reeslashess']);
    expect(glazeLineWidth('reeslashess', ree.size)).toBeLessThanOrEqual(width - 2 * 4);
    expect(glazeWordType('Glo Installs', width, max).lines).toEqual(['Glo Installs']);
    // Twelve letters: on two lines.
    expect(glazeWordType('Keyshe Nailss', width, max).lines).toEqual(['Keyshe', 'Nailss']);
    // A short name still stands at its biggest.
    expect(glazeWordType('saffi', width, max).size).toBe(max);
  });

  it('gives the name air and room at its ends on the website, where it ran together and was cut off', () => {
    // The website pulls no letters together and keeps Glo Installs on one line,
    // with room to spare at both ends, so the last letter is never trimmed.
    expect(GLAZE_WEB_SPACING.tracking).toBeGreaterThan(0);
    const name = glazeWordType('Glo Installs', 366, 168, GLAZE_WEB_SPACING);
    expect(name.lines).toEqual(['Glo Installs']);
    expect(glazeLineWidth('Glo Installs', name.size, GLAZE_WEB_SPACING)).toBeLessThanOrEqual(366 - name.size * 0.05);
  });

  it('sets the name as big as fits, breaking a long one at its middle space', () => {
    const short = glazeWordType('saffi', 378, 168);
    expect(short.lines).toEqual(['saffi']);
    expect(short.size).toBe(168);
    const one = glazeWordType('saffi lash', 378, 168);
    expect(one.lines).toEqual(['saffi lash']);
    expect(glazeLineWidth('saffi lash', one.size)).toBeLessThanOrEqual(378);
    // Too small on one line to read as the page's sign: two lines, bigger.
    const two = glazeWordType('amara lashes', 378, 168);
    expect(two.lines).toEqual(['amara', 'lashes']);
    expect(two.size).toBeGreaterThan(glazeWordType('amaralashes', 378, 168).size);
    const long = glazeWordType('the beauty room by chantelle', 378, 168);
    expect(long.lines).toHaveLength(2);
    for (const line of long.lines) expect(glazeLineWidth(line, long.size)).toBeLessThanOrEqual(378);
    expect(long.lines.join(' ')).toBe('the beauty room by chantelle');
    expect(glazeWordType('   ', 378, 168)).toEqual({ lines: [], size: 0 });
  });

  it('leaves room over an accented name', () => {
    expect(glazeWordAscent('renée')).toBeGreaterThan(glazeWordAscent('renee'));
    expect(glazeWordHeight(100, 1, 'zoë')).toBeGreaterThan(glazeWordHeight(100, 1, 'zoe'));
    expect(glazeWordHeight(100, 2)).toBeGreaterThan(glazeWordHeight(100, 1));
    expect(glazeWordHeight(0, 1)).toBe(0);
  });

  it('says what they do and where in one line, with either alone', () => {
    expect(glazeTagline('LASHES · BROWS', 'Peckham')).toBe('Lashes & brows, Peckham.');
    expect(glazeTagline('NAILS', '')).toBe('Nails.');
    expect(glazeTagline('', 'Leeds')).toBe('Leeds.');
    expect(glazeTagline('', '')).toBe('');
    expect(glazeFirstName('Saffi Lashes')).toBe('Saffi');
  });

  it('titles each section with a part in italic, and a custom title as typed', () => {
    expect(GLAZE_TITLES.reviews).toEqual(['what', 'they said']);
    render(<GlazeTitle section="reviews" custom={null} title="Reviews" ink="#6E1F3F" />);
    expect(screen.getByLabelText('Reviews')).toBeTruthy();
    expect(screen.getByText('they said')).toBeTruthy();
    render(<GlazeTitle section="reviews" custom="Kind words" title="Kind words" ink="#6E1F3F" />);
    expect(screen.getByText('Kind words')).toBeTruthy();
  });

  it('uses their own names for sections (Branding → Layout) in place of its own', () => {
    const colours = glazeColours('#6E1F3F', '#F6DDE3');
    render(<GlazeAbout colours={colours} title="Hi, I'm Saffi">{null}</GlazeAbout>);
    expect(screen.getByText("Hi, I'm Saffi")).toBeTruthy();
    expect(screen.queryByText('About me')).toBeNull();
    render(<GlazeFoot name="Saffi" location="Leeds" links={[]} hours={[{ label: 'Monday', isOpen: true, hours: '9am - 5pm' } as never]} colours={colours} onMessage={jest.fn()} contactTitle="Say hi" hoursTitle="When I'm in" />);
    expect(screen.getByText('Say hi')).toBeTruthy();
    expect(screen.getByText("When I'm in")).toBeTruthy();
  });

  it('puts forward the first service on the menu, and reads its photo', () => {
    const first = service(1, 'Lash lift', 45, { image: { uri: 'https://example.com/a.jpg' } });
    expect(glazeFeatured({ Lashes: [first, service(2, 'Infill', 30)], Brows: [service(3, 'Lamination', 40)] })).toBe(first);
    expect(glazeFeatured({ Empty: [], Brows: [service(3, 'Lamination', 40)] })?.name).toBe('Lamination');
    expect(glazeFeatured({})).toBeNull();
    expect(glazeImageUri(first.image)).toBe('https://example.com/a.jpg');
    expect(glazeImageUri(null)).toBeNull();
    expect(glazeImageUri(12)).toBeNull();
  });

  it('says the next free time as a day and a time', () => {
    expect(glazeWhen({ date: '2027-03-04', time: '14:30:00' })).toMatch(/2:30/);
  });

  it('shows the next free time on the top only when there is one', () => {
    const props = { name: 'Saffi Lashes', kicker: 'LASHES', location: 'Peckham', accent: '#6E1F3F', page: '#F6DDE3', tick: null, details: null };
    const onPress = jest.fn();
    const { rerender } = render(<GlazeHero {...props} next={null} onBookNow={jest.fn()} />);
    expect(screen.queryByText('Next free')).toBeNull();
    expect(screen.getByLabelText('Saffi Lashes')).toBeTruthy();
    rerender(<GlazeHero {...props} next={{ when: 'Tomorrow, 2:30pm', service: 'Lash lift · £45', uri: null, onPress }} onBookNow={jest.fn()} />);
    expect(screen.getByText('Tomorrow, 2:30pm')).toBeTruthy();
    fireEvent.press(screen.getByText('Tomorrow, 2:30pm'));
    expect(onPress).toHaveBeenCalled();
  });

  it('stands a cut-out in front of the name, and only takes a PNG as one', () => {
    expect(glazeCutout('https://x.supabase.co/storage/v1/object/public/provider-logos/u/portrait-1.png')).toMatch(/\.png$/);
    expect(glazeCutout('https://x/portrait-1.png?v=2')).toBe('https://x/portrait-1.png?v=2');
    expect(glazeCutout('https://x/portrait-1.jpg')).toBeNull();
    expect(glazeCutout(null)).toBeNull();
    const props = { name: 'Saffi Lashes', kicker: 'LASHES', location: 'Peckham', accent: '#6E1F3F', page: '#F6DDE3', tick: null, details: null, next: null };
    const { rerender } = render(<GlazeHero {...props} cutoutUri="https://x/me.png" />);
    fireEvent(screen.getByLabelText('Saffi Lashes').parent!, 'layout', { nativeEvent: { layout: { width: 390, height: 0, x: 0, y: 0 } } });
    // The cut-out stands at the foot of the name, named for them.
    expect(screen.getAllByLabelText('Saffi Lashes')).toHaveLength(2);
    // A photo that isn't a cut-out is never drawn over the name: the name alone.
    rerender(<GlazeHero {...props} cutoutUri="https://x/me.jpg" />);
    expect(screen.getAllByLabelText('Saffi Lashes')).toHaveLength(1);
  });

  it('gives the cut-out a size before it loads, so iPhone loads it at all', () => {
    render(<GlazeHero name="Glo Installs" kicker="" location="" accent="#6E1F3F" page="#F6DDE3" cutoutUri="https://x/cutout.png" next={null} tick={null} details={null} />);
    fireEvent(screen.getByLabelText('Glo Installs').parent!, 'layout', { nativeEvent: { layout: { width: 390, height: 0, x: 0, y: 0 } } });
    const frame = screen.getAllByLabelText('Glo Installs').find(node => node.props['accessibilityRole'] === 'image')!;
    const style = Object.assign({}, ...[frame.props['style']].flat(3).filter(Boolean));
    expect(style.height).toBeGreaterThan(100);
    expect(style.width).toBeGreaterThan(100);
    expect(style.opacity ?? 1).toBe(1);
  });

  it('leaves Book now off a page that can’t be booked', () => {
    render(<GlazeHero name="Saffi" kicker="" location="" accent="#6E1F3F" page="#F6DDE3" next={null} tick={null} details={null} />);
    expect(screen.queryByText('Book now')).toBeNull();
  });

  it('shows the complete top booking label and keeps the button usable', () => {
    const onBookNow = jest.fn();
    render(<GlazeHero name="Saffi" kicker="LASHES" location="Peckham" accent="#6E1F3F" page="#F6DDE3" next={null} tick={null} details={null} onBookNow={onBookNow} />);
    const label = screen.getByText('Book now');
    expect(label.props['numberOfLines']).toBeUndefined();
    expect(Object.assign({}, ...[label.props['style']].flat(3).filter(Boolean)).textAlign).toBe('center');
    fireEvent.press(label);
    expect(onBookNow).toHaveBeenCalledTimes(1);
  });

  it('takes turns between the band’s photos, and holds one still alone', () => {
    jest.useFakeTimers();
    const colours = glazeColours('#6E1F3F', '#F6DDE3');
    const uris = ['https://example.com/1.jpg', 'https://example.com/2.jpg', 'https://example.com/3.jpg'];
    const { rerender } = render(<GlazeBand photoUris={uris} service="Lash lift" when={null} detail="" price="£45" colours={colours} />);
    expect(screen.getByText('Lash lift.')).toBeTruthy();
    // Three photos, three dots, and the timer moves them on.
    jest.advanceTimersByTime(3600);
    rerender(<GlazeBand photoUris={uris.slice(0, 1)} service="Lash lift" when={null} detail="" price="£45" colours={colours} />);
    expect(screen.getByText('Lash lift.')).toBeTruthy();
    jest.useRealTimers();
  });

  it('goes through their categories on the menu card and opens the one shown', () => {
    const onSelect = jest.fn();
    render(
      <GlazeMenuCard
        categories={[{ name: 'Lashes', from: 'from £30', count: 2, uri: null }, { name: 'Brows', from: 'from £40', count: 1, uri: null }]}
        photoUris={[]}
        onSelect={onSelect}
        colours={glazeColours('#6E1F3F', '#F6DDE3')}
      />,
    );
    expect(screen.getByText('Lashes')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByText('Brows')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Brows, from £40'));
    expect(onSelect).toHaveBeenCalledWith('Brows');
  });

  it('pins up no more than its slots, and a tagged look books its service', () => {
    const onBook = jest.fn();
    const looks = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, uri: `https://example.com/${i}.jpg`, label: i === 0 ? 'Lash lift' : '', onBook: i === 0 ? onBook : undefined }));
    render(<GlazeBoard name="Saffi" looks={looks} colours={glazeColours('#6E1F3F', '#F6DDE3')} bookable />);
    // Nothing is placed until the board is measured.
    fireEvent(screen.getByTestId('glaze-board'), 'layout', { nativeEvent: { layout: { width: 340, height: 0, x: 0, y: 0 } } });
    expect(screen.getAllByRole('imagebutton').length + screen.getAllByRole('button').length).toBe(GLAZE_BOARD_LIMIT);
    expect(screen.getByText('Tap a look to book it')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Book this look: Lash lift'));
    expect(onBook).toHaveBeenCalled();
  });

  it('fits the menu card\'s category name to the card, so the web never cuts it to "Pre made…"', () => {
    // A short name stays big on one line.
    expect(glazeMenuWordType('Brows', 196)).toMatchObject({ lines: ['Brows'], size: 46 });
    // A long one breaks near its middle onto two lines that fit the card.
    const long = glazeMenuWordType('Pre made Wig installs', 196);
    expect(long.lines).toEqual(['Pre made Wig', 'installs']);
    expect(long.size).toBeGreaterThanOrEqual(20);
    expect(long.size).toBeLessThanOrEqual(32);
    // Each line fits at Jost Light's widest real letters (0.451 a lowercase, 0.3 a space).
    for (const line of long.lines) expect(line.length * 0.47 * long.size).toBeLessThanOrEqual(196);
    // The line is tall enough that a phone keeps the tops of the letters.
    expect(long.lineHeight / long.size).toBeGreaterThanOrEqual(1.07 + 0.375);
    expect(GLAZE_JOST_LINE).toBeGreaterThanOrEqual(1.445);
    // Two lines still sit inside the 300-high card (one line at 46 took 67).
    expect(long.lineHeight * 2).toBeLessThanOrEqual(67 + 28);
  });

  it('draws the category name at its fitted size, with nothing left to shrink it', () => {
    render(<GlazeMenuCard categories={[{ name: 'Pre made Wig installs', from: 'from £65', count: 3, uri: null }]} photoUris={[]} colours={glazeColours('#6E1F3F', '#F6DDE3')} />);
    fireEvent(screen.getByText('Pre made Wig installs'), 'layout', { nativeEvent: { layout: { width: 196, height: 200, x: 0, y: 0 } } });
    const word = screen.getByText('Pre made Wig\ninstalls');
    expect(word.props['adjustsFontSizeToFit']).toBeUndefined();
    expect(word.props['numberOfLines']).toBe(2);
  });

  it('folds a description without its empty lines, so "Includes" never sits over a lone "…"', () => {
    expect(foldedDescription('Includes \n\n13x4\n13x6')).toBe('Includes\n13x4\n13x6');
    expect(foldedDescription('Includes\n \n\nClosure Re installs \nFrontal Re Installs')).toBe('Includes\nClosure Re installs \nFrontal Re Installs');
    expect(foldedDescription('One line')).toBe('One line');
  });

  it('draws the top at a phone\'s width on the web, so the name is the size it is in the app (owner, 2026-12-18)', () => {
    const { Platform } = jest.requireActual('react-native');
    const props = { name: 'Glo Installs', kicker: 'HAIR', location: 'Leytonstone', accent: '#6E1F3F', page: '#F6DDE3', tick: null, details: null, next: null };
    const flat = (style: unknown) => Object.assign({}, ...[style].flat(3).filter(Boolean));
    const stageOf = (tree: ReturnType<typeof render>) => tree.UNSAFE_root.findAll((node: { props: { onLayout?: unknown; style?: unknown } }) => typeof node.props.onLayout === 'function' && flat(node.props.style).minHeight === 240)[0]!;
    const app = render(<GlazeHero {...props} />);
    expect(flat(stageOf(app).props['style']).maxWidth).toBeUndefined();
    app.unmount();
    const os = Platform.OS;
    Platform.OS = 'web';
    try {
      const web = render(<GlazeHero {...props} />);
      expect(flat(stageOf(web).props['style'])).toMatchObject({ maxWidth: GLAZE_WEB_TOP_WIDTH, alignSelf: 'center' });
    } finally {
      Platform.OS = os;
    }
    // A standard iPhone, not the web page's 480.
    expect(GLAZE_WEB_TOP_WIDTH).toBeGreaterThanOrEqual(375);
    expect(GLAZE_WEB_TOP_WIDTH).toBeLessThanOrEqual(430);
  });
});

describe('the big name on the website (owner, 2026-12-20: "the beginning letter and end letter get cut off in web")', () => {
  const wordmark = (paint: { top?: string; foot?: string; solid?: string }) =>
    JSON.stringify(render(<GlazeWordmark text="yasmin beauty" width={369} max={168} {...paint} />).toJSON());
  afterEach(() => { jest.restoreAllMocks(); });

  it('shows its gradient through the letters: Safari slices the ends off letters filled with one', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const drawn = wordmark({ top: '#F0D8E4', foot: '#D28DB0' });
    expect(drawn).toContain('RNSVGClipPath');
    expect(drawn).toContain('RNSVGRect');
  });

  it('keeps the font its own weight, where a browser would embolden a heading', () => {
    const solid = { solid: '#6E1F3F' };
    expect(wordmark(solid)).not.toContain('"fontWeight":"normal"');
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(wordmark(solid)).toContain('"fontWeight":"normal"');
  });

  it('fills the letters themselves in the app, and wherever the name is one colour', () => {
    expect(wordmark({ top: '#F0D8E4', foot: '#D28DB0' })).not.toContain('RNSVGClipPath');
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(wordmark({ solid: '#6E1F3F' })).not.toContain('RNSVGClipPath');
  });
});
