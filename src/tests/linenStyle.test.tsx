import React from 'react';
import { Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, pourBandStyle, pourPalette, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  LINEN_LINES, LinenAboutPhotos, LinenFolds, LinenFoot, LinenHero, LinenTitle, LinenCarousel,
  linenAboutPair,
  linenColours, linenNameHalves, linenSmallCapsWidth, linenCarouselPlace, linenCarouselService, linenDrawOrder, linenBehindStrip, linenCarouselDrawn, linenCarouselLoops, LINEN_SIDE_ROOM,
} from '../features/providers/heroes/LinenHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const IVORY = linenColours('#7A6351', '#FBF9F4');
const palette = (background = '#FBF9F4'): PageStylePalette => ({
  text: '#261C16', sub: '#5F574D', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#7A6351',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('linen'),
}) as PageStylePalette;

describe('Linen (owner, 2026-12-24, after an ivory nail-studio site)', () => {
  it('has its own top, titles, policies, services, Book and photos, used by no other fixed style', () => {
    const style = getPageStyle('linen');
    const own = { hero: 'linenTop', heading: 'linenPair', policies: 'linenFolds', serviceLayout: 'linenSwipe', buttonShape: 'linenPill', photoLayout: 'linenCaptions' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'linen')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.linenPage).map(s => s.key)).toEqual(['linen']);
    // The two tilted photos at the top (owner, 2026-12-24: keep them, with the logo).
    expect(heroPhotoPickLimit(style)).toBe(2);
    expect(policiesBringOwnSurface(style)).toBe(true);
  });

  it('opens in ivory with a warm taupe, as the site it is after', () => {
    expect(getPageStyle('linen').ownColours).toEqual({ backdrop: '#FBF9F4', card: '#F2EDE4', accent: '#7A6351', sheet: '#FBF9F4' });
  });

  it('runs the services, About, reviews, the work and the policies, with hours and contact last', () => {
    const order = resolveBlockOrder(null, getPageStyle('linen'));
    expect(order.slice(0, 6)).toEqual(['services', 'about', 'reviews', 'photos', 'policies', 'ownSections']);
    expect(order[order.length - 1]).toBe('hoursContact');
  });

  it('puts the services and the work on a sand band, and nothing else', () => {
    const page = palette();
    const services = pourPalette(page, 'services');
    expect(services.background).toBe(IVORY.band);
    expect(services.background).not.toBe('#FBF9F4');
    expect(pourBandStyle(services)).toMatchObject({ backgroundColor: IVORY.band, marginHorizontal: -20 });
    expect(pourPalette(page, 'portfolio').background).toBe(IVORY.band);
    expect(pourPalette(page, 'about')).toBe(page);
    expect(pourBandStyle(pourPalette(page, 'policies'))).toBeNull();
  });

  it('draws the band in their Card colour when they make their own colours, as every box is', () => {
    const own = { ...palette(), roleCard: '#E8DCCB' } as PageStylePalette;
    expect(pourPalette(own, 'services').background).toBe('#E8DCCB');
    expect(pourPalette(own, 'portfolio').background).toBe('#E8DCCB');
  });

  it('keeps its words readable on ivory and on a dark page', () => {
    for (const colours of [IVORY, linenColours('#D8C3AE', '#1C1511'), linenColours('#F0E6DA', '#FBF9F4')]) {
      expect(contrastRatio(colours.ink, colours.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.soft, colours.band)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.title, colours.band)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.accent, colours.band)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onButton, colours.button[0])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onButton, colours.button[1])).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('Linen\'s name', () => {
  it('splits at "by", else before the last word (or the pair round an "&"), and keeps one word whole', () => {
    expect(linenNameHalves('Nails by Ama')).toEqual({ opening: 'Nails', close: 'by Ama' });
    expect(linenNameHalves('Lashes BY Nia Jones')).toEqual({ opening: 'Lashes', close: 'BY Nia Jones' });
    expect(linenNameHalves('Glow Studio London')).toEqual({ opening: 'Glow Studio', close: 'London' });
    expect(linenNameHalves('Reeslashess')).toEqual({ opening: 'Reeslashess', close: null });
    expect(linenNameHalves('Halo Lash & Brow')).toEqual({ opening: 'Halo', close: 'Lash & Brow' });
    expect(linenNameHalves('Lash & Brow')).toEqual({ opening: 'Lash', close: '& Brow' });
  });

  it('measures the small capitals narrower than full capitals', () => {
    expect(linenSmallCapsWidth('Nails')).toBeGreaterThan(0);
    expect(linenSmallCapsWidth('Nails')).toBeLessThan(linenSmallCapsWidth('N') + linenSmallCapsWidth('AILS') + 0.01);
  });

  it('reads the whole name to a screen reader, with Book going to the services', () => {
    const onBookNow = jest.fn();
    const page = render(
      <LinenHero name="Nails by Ama" phrase="Nail artist" location="Peckham" accent="#7A6351" page="#FBF9F4"
        logo={() => null} portraitUri={null} photoUris={[]} onBookNow={onBookNow} tick={null} details={null} />,
    );
    expect(page.getByLabelText('Nails by Ama')).toBeTruthy();
    expect(page.getByText('Nail artist · Peckham')).toBeTruthy();
    fireEvent.press(page.getByLabelText('Book now. Go to services'));
    expect(onBookNow).toHaveBeenCalled();
  });

  it('has no Book on a link-only page, their logo, and two tilted photos only when it has them', () => {
    const logo = jest.fn((size: number) => <Text>{`logo ${size}`}</Text>);
    const page = render(
      <LinenHero name="Nails by Ama" phrase="" location="" accent="#7A6351" page="#FBF9F4"
        logo={logo} portraitUri={null} photoUris={[]} tick={null} details={null} />,
    );
    expect(page.queryByLabelText('Book now. Go to services')).toBeNull();
    expect(page.getByText('logo 92')).toBeTruthy();
    expect(page.queryByLabelText('A photo of my work')).toBeNull();
    const withPhotos = render(
      <LinenHero name="Nails by Ama" phrase="" location="" accent="#7A6351" page="#FBF9F4"
        logo={logo} portraitUri="https://x/me.jpg" photoUris={['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg']} tick={null} details={null} />,
    );
    expect(withPhotos.getAllByLabelText('A photo of my work')).toHaveLength(2);
    expect(withPhotos.getByLabelText('Photo of Nails by Ama')).toBeTruthy();
    expect(withPhotos.getByText('logo 92')).toBeTruthy();
  });
});

describe('Linen\'s services, swinging round (owner, 2026-12-24: the old look, the switch rotating)', () => {
  const photos = [
    { source: 'https://x/1.jpg', name: 'Gel Manicure' },
    { source: 'https://x/2.jpg', name: 'BIAB' },
    { source: null, name: 'Nail Art' },
  ];

  it('has the middle photo in front and the next ones behind it either side, smaller and darker (owner, 2026-12-24: "a behind situation")', () => {
    expect(linenCarouselPlace(0, 300)).toEqual({ x: 0, y: 0, deg: 0, scale: 1, opacity: 1, shade: 0 });
    const right = linenCarouselPlace(1, 300);
    const left = linenCarouselPlace(-1, 300);
    expect(right.x).toBeGreaterThan(0);
    expect(right.x).toBe(-left.x);
    // Flat, not leaning: they sit behind, not off to the side.
    expect(right.deg).toBe(0);
    expect(right.scale).toBeLessThan(1);
    expect(right.shade).toBeGreaterThan(0);
    expect(linenCarouselPlace(1.5, 300).opacity).toBe(0);
  });

  it('tucks most of each side photo behind the middle one, with a strip showing past its edge', () => {
    for (const width of [200, 240, 300]) {
      const side = linenCarouselPlace(1, width);
      const half = (width / 2) * side.scale;
      // Its inner edge is well under the middle photo...
      expect(side.x - half).toBeLessThan(width / 2 - width * 0.4);
      // ...and a strip shows past the middle photo's edge, inside the room
      // the list leaves either side.
      const strip = side.x + half - width / 2;
      expect(strip).toBeGreaterThanOrEqual(24);
      expect(strip).toBeLessThanOrEqual(LINEN_SIDE_ROOM + 12);
    }
  });

  it('draws the middle photo last, so it is always on top, whatever the phone does with zIndex', () => {
    const order = linenDrawOrder(5, [2, 3, 4, 5, 6, 7, 8]);
    expect(order[order.length - 1]).toBe(5);
    const distances = order.map(k => Math.abs(k - 5));
    expect(distances).toEqual([...distances].sort((a, b) => b - a));
  });

  it('swings the two photos out wide as they swap, then tucks the old one behind (owner, 2026-12-24: "the switch should be a bit bigger, like a drag")', () => {
    const rest = linenCarouselPlace(1, 300);
    const half = linenCarouselPlace(0.5, 300);
    // Halfway, it's further out than where it rests behind: a real swap,
    // not a short slide.
    expect(half.x).toBeGreaterThan(rest.x);
    expect(half.x).toBeGreaterThanOrEqual(300 * 0.4);
    // And it moves smoothly: no jump either side of a turn.
    expect(linenCarouselPlace(0.001, 300).x).toBeLessThan(2);
    expect(Math.abs(linenCarouselPlace(0.999, 300).x - rest.x)).toBeLessThan(2);
    expect(Math.abs(linenCarouselPlace(1.001, 300).x - rest.x)).toBeLessThan(2);
    expect(half.scale).toBeLessThan(1);
    expect(half.scale).toBeGreaterThan(rest.scale);
  });

  it('shows more of the photos behind where the page leaves room at its sides', () => {
    expect(linenBehindStrip(0)).toBe(LINEN_SIDE_ROOM);
    expect(linenBehindStrip(16)).toBeGreaterThan(LINEN_SIDE_ROOM);
    // Never right to the screen's edge.
    expect(linenBehindStrip(16)).toBeLessThan(LINEN_SIDE_ROOM + 16);
    const side = linenCarouselPlace(1, 240, linenBehindStrip(16));
    expect(side.x + (240 / 2) * side.scale - 240 / 2).toBeCloseTo(linenBehindStrip(16));
  });

  it('shows each of two services once: no photo of the other on both sides (owner, 2026-12-24: "if there\'s only 2 there\'s only 2")', () => {
    expect(linenCarouselLoops(2)).toBe(false);
    expect(linenCarouselDrawn(0, 2)).toEqual([0, 1]);
    expect(linenCarouselDrawn(1, 2)).toEqual([0, 1]);
    expect(linenCarouselDrawn(0, 1)).toEqual([0]);
    // Three or more come round, with a few drawn either side.
    expect(linenCarouselLoops(3)).toBe(true);
    expect(linenCarouselDrawn(0, 3)).toContain(-1);
  });

  it('with two, a screen reader turn past the end goes back to the other one', () => {
    const onTurn = jest.fn();
    const page = render(
      <GestureHandlerRootView><LinenCarousel count={2} index={0} onTurn={onTurn} photos={photos.slice(0, 2)} photoWidth={300} onOpenPhotos={jest.fn()} colours={IVORY}>
        <Text>the card</Text>
      </LinenCarousel></GestureHandlerRootView>,
    );
    // Each service's photo once.
    expect(page.getAllByLabelText('Gel Manicure', { includeHiddenElements: true })).toHaveLength(1);
    expect(page.getAllByLabelText('BIAB', { includeHiddenElements: true })).toHaveLength(1);
    const turn = (actionName: string) => fireEvent(page.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName } });
    turn('increment');
    expect(onTurn).toHaveBeenLastCalledWith(1);
    turn('increment');
    expect(onTurn).toHaveBeenLastCalledWith(0);
    turn('decrement');
    expect(onTurn).toHaveBeenLastCalledWith(1);
    expect(page.getAllByLabelText('Gel Manicure', { includeHiddenElements: true })).toHaveLength(1);
  });

  it('comes back round past either end', () => {
    expect(linenCarouselService(3, 3)).toBe(0);
    expect(linenCarouselService(-1, 3)).toBe(2);
    expect(linenCarouselService(-4, 3)).toBe(2);
  });

  it('has no arrows, turns for a screen reader, comes round past the first, and opens the middle one', () => {
    const onTurn = jest.fn();
    const onOpenPhotos = jest.fn();
    const page = render(
      <GestureHandlerRootView><LinenCarousel count={3} index={0} onTurn={onTurn} photos={photos} photoWidth={300} onOpenPhotos={onOpenPhotos} colours={IVORY}>
        <Text>the card</Text>
      </LinenCarousel></GestureHandlerRootView>,
    );
    expect(page.getByText('the card')).toBeTruthy();
    expect(page.queryByLabelText('Next service')).toBeNull();
    expect(page.queryByLabelText('Previous service')).toBeNull();
    const turn = (actionName: string) => fireEvent(page.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName } });
    expect(page.getByLabelText('1 / 3')).toBeTruthy();
    turn('increment');
    expect(onTurn).toHaveBeenLastCalledWith(1);
    turn('decrement');
    expect(onTurn).toHaveBeenLastCalledWith(0);
    turn('decrement');
    expect(onTurn).toHaveBeenLastCalledWith(2);
    // Now Nail Art (no photo, its initial) is in the middle: a tap opens it.
    fireEvent.press(page.getByLabelText('Nail Art'));
    expect(onOpenPhotos).toHaveBeenLastCalledWith(2);
    expect(page.getAllByText('N', { includeHiddenElements: true }).length).toBeGreaterThan(0);
  });

  it('is one photo and nothing to turn for one service', () => {
    const page = render(
      <GestureHandlerRootView><LinenCarousel count={1} index={0} onTurn={jest.fn()} photos={photos.slice(0, 1)} photoWidth={300} onOpenPhotos={jest.fn()} colours={IVORY}>
        <Text>the card</Text>
      </LinenCarousel></GestureHandlerRootView>,
    );
    expect(page.queryByRole('adjustable')).toBeNull();
    expect(page.getAllByLabelText('Gel Manicure', { includeHiddenElements: true })).toHaveLength(1);
  });
});

describe('Linen\'s About photos (owner, 2026-12-24: "pick image above about")', () => {
  it('puts the first pick big and the second over its corner', () => {
    expect(linenAboutPair(['p1.jpg', 'p2.jpg'], 'me.jpg', ['w1.jpg', 'w2.jpg'])).toEqual({ main: 'p1.jpg', second: 'p2.jpg' });
  });

  it('with one pick, the big one is the pick and a work photo goes over it', () => {
    expect(linenAboutPair(['w1.jpg'], 'me.jpg', ['w1.jpg', 'w2.jpg'])).toEqual({ main: 'w1.jpg', second: 'w2.jpg' });
    expect(linenAboutPair(['p1.jpg'], null, [])).toEqual({ main: 'p1.jpg', second: null });
  });

  it('with none picked, is their photo with their first work photo over it, as before', () => {
    expect(linenAboutPair([], 'me.jpg', ['w1.jpg', 'w2.jpg'])).toEqual({ main: 'me.jpg', second: 'w1.jpg' });
    expect(linenAboutPair([], null, ['w1.jpg'])).toEqual({ main: 'w1.jpg', second: null });
    expect(linenAboutPair([], null, [])).toEqual({ main: null, second: null });
  });

  it('draws nothing without a photo', () => {
    const page = render(<LinenAboutPhotos main={null} second={null} name="Ama" colours={IVORY} />);
    expect(page.queryByLabelText('Photo of Ama')).toBeNull();
  });
});

describe('Linen\'s titles', () => {
  it('puts the approved two lines under the section\'s name, read as the plain title', () => {
    expect(LINEN_LINES.services).toEqual(['Pick your', 'next look.']);
    expect(LINEN_LINES.portfolio).toEqual(['Saw it. Saved it.', 'Booked it.']);
    const page = render(<LinenTitle section="services" custom={null} title="Services" colours={IVORY} />);
    expect(page.getByLabelText('Services')).toBeTruthy();
    expect(page.getByText('Services')).toBeTruthy();
    expect(page.getByText(/Pick your/)).toBeTruthy();
    expect(page.getByText('next look.')).toBeTruthy();
  });

  it('uses the provider\'s own name for a section, and the serif alone where there are no lines', () => {
    expect(render(<LinenTitle section="services" custom="The menu" title="Services" colours={IVORY} />).getByText('The menu')).toBeTruthy();
    const keyInfo = render(<LinenTitle section="keyInfo" custom={null} title="Before your appointment" colours={IVORY} />);
    expect(keyInfo.getByLabelText('Before your appointment')).toBeTruthy();
    expect(keyInfo.queryByText(/next look/)).toBeNull();
  });
});

describe('Linen\'s numbered rows', () => {
  it('numbers each row, opens the first, and opens another on a tap', () => {
    const page = render(
      <LinenFolds
        colours={IVORY}
        rows={[
          { key: 'deposit', label: 'Deposit', value: '£15 holds your time' },
          { key: 'late', label: 'Running late', value: 'Message me' },
        ]}
      />,
    );
    expect(page.getByText('01')).toBeTruthy();
    expect(page.getByText('02')).toBeTruthy();
    expect(page.getByText('£15 holds your time')).toBeTruthy();
    expect(page.queryByText('Message me')).toBeNull();
    fireEvent.press(page.getByLabelText('Running late'));
    expect(page.getByText('Message me')).toBeTruthy();
    expect(page.queryByText('£15 holds your time')).toBeNull();
  });

  it('shows every policy open, with no plus or minus (owner, 2026-12-24)', () => {
    const page = render(
      <LinenFolds
        colours={IVORY}
        allOpen
        rows={[
          { key: 'deposit', label: 'Deposit', value: '£15 holds your time' },
          { key: 'late', label: 'Running late', value: 'Message me' },
        ]}
      />,
    );
    expect(page.getByText('£15 holds your time')).toBeTruthy();
    expect(page.getByText('Message me')).toBeTruthy();
    expect(page.queryByRole('button')).toBeNull();
    expect(page.getByText('02')).toBeTruthy();
  });
});

describe('Linen\'s foot', () => {
  it('asks if they are ready with Book, then the name in lowercase', () => {
    const onBook = jest.fn();
    const page = render(<LinenFoot name="Nails by Ama" handle="nailsbyama" colours={IVORY} onBook={onBook} onInstagram={jest.fn()} />);
    expect(page.getByText('nails by ama')).toBeTruthy();
    expect(page.getByText('Your next appointment')).toBeTruthy();
    expect(page.getByText('@nailsbyama')).toBeTruthy();
    fireEvent.press(page.getByLabelText('Book now. Go to services'));
    expect(onBook).toHaveBeenCalled();
  });

  it('leaves the card out on a link-only page', () => {
    const page = render(<LinenFoot name="Nails by Ama" handle="" colours={IVORY} onInstagram={jest.fn()} />);
    expect(page.queryByText('Your next appointment')).toBeNull();
    expect(page.getByText('Thank you for choosing me')).toBeTruthy();
  });
});
