import React from 'react';
import { FlatList } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { ProviderPortfolioSection } from '../features/providers/ProviderProfileSections';
import { styleBlockOrder } from '../features/providers/page/sectionOrder';
import { HERO_TOP_PADDING, WEB_HERO_TOP_PADDING, heroTopPadding } from '../features/providers/page/heroTopPadding';
import { TonalPhotoPager } from '../features/providers/page/ProviderPageServices';
import {
  TONAL_PHOTO_HOLD_MS,
  TONAL_PHOTO_SETTLE_MS,
  TONAL_RADIUS,
  TonalAbout,
  TonalFoot,
  TonalHero,
  tonalCategoryWord,
  tonalColours,
  tonalFirstName,
  tonalGiantType,
  tonalHeadline,
} from '../features/providers/heroes/TonalHero';
import type { DbPortfolioItem } from '../types/database';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#8E5D66',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('tonal'),
});

const portfolioItem = (id: string): DbPortfolioItem => ({
  id, provider_id: 'p1', service_id: null, image_url: `https://example.com/${id}.jpg`, caption: null,
  category: null, tags: null, price: null, aspect_ratio: 1, is_featured: false, hero_frame: null,
  created_at: '2026-12-11T00:00:00Z', vibe_tags: null, occasion_tags: null, trend_names: null,
  hair_type_shown: null, skin_tone_shown: null,
});

describe('Tonal (owner, 2026-12-11, after rhodeskin.com)', () => {
  it('has its own top, titles, rows, cards, looks and pill, used by no other fixed style', () => {
    const tonal = getPageStyle('tonal');
    const own = { hero: 'tonalTop', heading: 'tonalLower', policies: 'tonalRows', serviceLayout: 'tonalCards', buttonShape: 'tonalPill', photoLayout: 'tonalLooks' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(tonal[part as keyof typeof tonal]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'tonal')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(tonal.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.tonalPage).map(s => s.key)).toEqual(['tonal']);
    expect(heroPhotoPickLimit(tonal)).toBe(4);
    expect(policiesBringOwnSurface(tonal)).toBe(true);
    expect(serviceCardSurface(tonal, { card: '#FFFFFF', accent: '#67645E', sheet: '#FFFFFF' })).toMatchObject({
      backgroundColor: tonalColours('#67645E', '#FFFFFF').card,
      borderRadius: TONAL_RADIUS,
    });
  });

  it('runs as the mockup: the menu, the looks, About, the policies, and the foot last', () => {
    const order = styleBlockOrder(getPageStyle('tonal'));
    expect(order.slice(0, 4)).toEqual(['services', 'photos', 'about', 'policies']);
    expect(order[order.length - 1]).toBe('hoursContact');
    expect(new Set(order).size).toBe(order.length);
  });

  it('starts its name card clear of the back and share buttons', () => {
    expect(heroTopPadding('tonalTop', true, 120)).toBe(136);
    expect(heroTopPadding('tonalTop', true, undefined)).toBe(HERO_TOP_PADDING);
    // The website has nothing over the page, so every top starts higher there.
    expect(heroTopPadding('tonalTop', true, undefined, true)).toBe(WEB_HERO_TOP_PADDING);
    expect(heroTopPadding('stacked', false, 120, true)).toBeLessThan(HERO_TOP_PADDING);
  });

  it('keeps every word readable on its cards, and the cards a step from the page, light or dark', () => {
    for (const [accent, page] of [['#67645E', '#FFFFFF'], ['#8E5D66', '#FBF2EC'], ['#E8CBCF', '#FFFFFF'], ['#FFFFFF', '#FFFFFF'], ['#8E5D66', '#141210'], ['#000000', '#000000']]) {
      const colours = tonalColours(accent!, page!);
      expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.soft, colours.card)).toBeGreaterThanOrEqual(3);
      expect(colours.card).not.toBe(page);
    }
    // rhode's own: a warm grey on white, with cards a pale wash of it.
    expect(contrastRatio(tonalColours('#67645E', '#FFFFFF').card, '#FFFFFF')).toBeLessThan(1.25);
  });

  it('says what they do and where in lowercase, with either one alone', () => {
    expect(tonalHeadline('LASHES · BROWS', 'Hackney')).toBe('lashes & brows in hackney');
    expect(tonalHeadline('LASHES · BROWS · LIFTS', '')).toBe('lashes, brows & lifts');
    expect(tonalHeadline('', 'Hackney, London')).toBe('hackney, london');
    expect(tonalHeadline('', '')).toBe('');
    expect(tonalCategoryWord(' Lashes ')).toBe('lashes');
    expect(tonalFirstName('Amara Lash Studio')).toBe('Amara');
  });

  it('letters the name in lowercase on its own card, and puts Book only where there is a menu', () => {
    const onBookNow = jest.fn();
    const withBook = render(<TonalHero name="Amara Lash Studio" kicker="LASHES" location="Hackney" accent="#67645E" page="#FFFFFF" photoUris={[]} onBookNow={onBookNow} tick={null} details={null} />);
    expect(withBook.getByRole('header', { name: 'Amara Lash Studio' })).toBeTruthy();
    expect(withBook.getByText('amara lash studio')).toBeTruthy();
    expect(withBook.getByText('lashes in hackney')).toBeTruthy();
    fireEvent.press(withBook.getByText('BOOK NOW'));
    expect(onBookNow).toHaveBeenCalled();
    const linkOnly = render(<TonalHero name="Amara" kicker="" location="" accent="#67645E" page="#FFFFFF" photoUris={[]} tick={null} details={null} />);
    expect(linkOnly.queryByText('BOOK NOW')).toBeNull();
  });

  it('goes through the top photos by itself, round to the first, and waits while a finger is on them (owner, 2026-12-20)', () => {
    jest.useFakeTimers();
    const scrollTo = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
    try {
      const onOpenPhoto = jest.fn();
      const top = render(
        <TonalHero name="Amara" kicker="" location="" accent="#67645E" page="#FFFFFF" photoUris={['a.jpg', 'b.jpg']} onOpenPhoto={onOpenPhoto} tick={null} details={null} />,
      );
      fireEvent(top.UNSAFE_root.find(node => typeof node.type === 'string' && !!node.props['onLayout']), 'layout', { nativeEvent: { layout: { width: 300, height: 300 } } });
      const photos = () => top.getByTestId('tonal-top-photos');
      const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
      const scrolled = (x: number) => fireEvent(photos(), 'scroll', { nativeEvent: { contentOffset: { x, y: 0 }, contentSize: { width: 900, height: 300 }, layoutMeasurement: { width: 300, height: 300 } } });

      expect(top.getByLabelText('1 / 2')).toBeTruthy();
      wait(TONAL_PHOTO_HOLD_MS);
      expect(scrollTo).toHaveBeenLastCalledWith({ offset: 300, animated: true });
      scrolled(300);
      expect(top.getByLabelText('2 / 2')).toBeTruthy();

      // A finger on the photos holds them where they are.
      scrollTo.mockClear();
      fireEvent(photos(), 'scrollBeginDrag', { nativeEvent: {} });
      wait(TONAL_PHOTO_HOLD_MS * 3);
      expect(scrollTo).not.toHaveBeenCalled();
      fireEvent(photos(), 'scrollEndDrag', { nativeEvent: {} });

      // Past the last it slides on to a copy of the first, then swaps it for the real one.
      wait(TONAL_PHOTO_HOLD_MS);
      expect(scrollTo).toHaveBeenLastCalledWith({ offset: 600, animated: true });
      scrolled(600);
      expect(top.getByLabelText('1 / 2')).toBeTruthy();
      const shown = top.getAllByLabelText('Amara featured work');
      fireEvent.press(shown[shown.length - 1]!);
      expect(onOpenPhoto).toHaveBeenLastCalledWith(0);
      wait(TONAL_PHOTO_SETTLE_MS);
      expect(scrollTo).toHaveBeenLastCalledWith({ offset: 0, animated: false });

      // One photo has nowhere to go.
      top.unmount();
      scrollTo.mockClear();
      const one = render(<TonalHero name="Amara" kicker="" location="" accent="#67645E" page="#FFFFFF" photoUris={['a.jpg']} tick={null} details={null} />);
      fireEvent(one.UNSAFE_root.find(node => typeof node.type === 'string' && !!node.props['onLayout']), 'layout', { nativeEvent: { layout: { width: 300, height: 300 } } });
      wait(TONAL_PHOTO_HOLD_MS * 2);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      scrollTo.mockRestore();
      jest.useRealTimers();
    }
  });

  it('titles its sections in bold lowercase, read out as the plain title', () => {
    const { getByText, getByLabelText } = render(<PageSectionHeading section="services" palette={palette('#FFFFFF')} />);
    expect(getByText('the menu')).toBeTruthy();
    expect(getByLabelText('Services')).toBeTruthy();
    expect(render(<PageSectionHeading section="policies" palette={palette('#FFFFFF')} />).getByText('before you book')).toBeTruthy();
    // Owner, 2026-12-11: not "kind words".
    expect(render(<PageSectionHeading section="reviews" palette={palette('#FFFFFF')} />).getByText('reviews')).toBeTruthy();
  });

  it('puts the looks on their own card under "looks by" their first name, with Instagram only when they have it', () => {
    const onInstagram = jest.fn();
    const items = [portfolioItem('a'), portfolioItem('b')];
    const withIg = render(
      <ProviderPortfolioSection items={items} palette={palette('#FFFFFF')} onOpenImage={jest.fn()} tonal={{ name: 'Amara Lash Studio', onInstagram }} />,
    );
    expect(withIg.getByText('looks by amara')).toBeTruthy();
    expect(withIg.queryByTestId('portfolio-styled-heading')).toBeNull();
    fireEvent.press(withIg.getByText('MORE ON INSTAGRAM'));
    expect(onInstagram).toHaveBeenCalled();
    const without = render(<ProviderPortfolioSection items={items} palette={palette('#FFFFFF')} onOpenImage={jest.fn()} tonal={{ name: 'Amara' }} />);
    expect(without.queryByText('MORE ON INSTAGRAM')).toBeNull();
  });

  it('sets the first sentence of their About big, with Message by their first name', () => {
    const onMessage = jest.fn();
    const { getByText } = render(
      <TonalAbout uri={null} name="Amara Lash Studio" lead="Eight years of lashes in east London." colours={tonalColours('#67645E', '#FFFFFF')} onMessage={onMessage} />,
    );
    expect(getByText('Eight years of lashes in east London.')).toBeTruthy();
    fireEvent.press(getByText('MESSAGE AMARA'));
    expect(onMessage).toHaveBeenCalled();
  });

  it('sets the whole name at the foot at a size that fits the card, never cut off (owner, 2026-12-11)', () => {
    for (const name of ['amara', 'amara lash studio', 'the brow and lash collective of east london']) {
      const type = tonalGiantType(name, 318);
      expect(type.text.replace('\n', ' ')).toBe(name);
      for (const line of type.text.split('\n')) {
        const letters = line.replace(/\s/g, '').length;
        const spaces = line.length - letters;
        expect(type.fontSize * (letters * 0.58 + spaces * 0.25)).toBeLessThanOrEqual(318);
      }
      expect(type.lineHeight).toBeGreaterThanOrEqual(type.fontSize * 1.19);
      expect(type.fontSize).toBeLessThanOrEqual(120);
    }
    expect(tonalGiantType('amara', 318).lines).toBe(1);
    expect(tonalGiantType('the brow and lash collective of east london', 318).lines).toBe(2);
    const { getByText } = render(<TonalFoot name="Amara Lash Studio" location="" links={[]} hours={[]} colours={tonalColours('#67645E', '#FFFFFF')} onMessage={jest.fn()} />);
    expect(() => getByText('amara lash studio')).toThrow(); // drawn once its width is known
  });

  it('ends on the hours, the ways in and the area, and a Message box', () => {
    const onMessage = jest.fn();
    const onInstagram = jest.fn();
    const { getByText, queryByText } = render(
      <TonalFoot
        name="Amara Lash Studio"
        location="Hackney, E8"
        links={[{ key: 'instagram', label: 'Instagram', a11y: 'Instagram: @amara', onPress: onInstagram }]}
        hours={[{ label: 'Tue – Fri', isOpen: true, hours: '10:00 – 19:00' }]}
        colours={tonalColours('#67645E', '#FFFFFF')}
        onMessage={onMessage}
      />,
    );
    expect(getByText('HOURS')).toBeTruthy();
    expect(getByText('Hackney, E8')).toBeTruthy();
    fireEvent.press(getByText('Instagram'));
    expect(onInstagram).toHaveBeenCalled();
    fireEvent.press(getByText('Ask Amara anything'));
    expect(onMessage).toHaveBeenCalled();
    // No hours set: no empty column.
    const bare = render(<TonalFoot name="Amara" location="" links={[]} hours={[]} colours={tonalColours('#67645E', '#FFFFFF')} onMessage={onMessage} />);
    expect(bare.queryByText('HOURS')).toBeNull();
    expect(queryByText('CONTACT')).toBeTruthy();
  });

  it("swipes through a service's photos on its card, with no swipe badge (owner, 2026-12-12)", () => {
    const images = [{ uri: 'a.jpg' }, { uri: 'b.jpg' }, { uri: 'c.jpg' }];
    const onOpen = jest.fn();
    const withLayout = (node: { props: Record<string, unknown> }) => typeof node.props['onLayout'] === 'function';
    const pager = render(<TonalPhotoPager images={images} name="Lash lift" wash="#EEEEEE" onOpen={onOpen} />);
    // Nothing to page until the photo knows its width.
    expect(pager.queryAllByRole('imagebutton')).toHaveLength(0);
    fireEvent(pager.UNSAFE_root.find(withLayout), 'layout', { nativeEvent: { layout: { width: 268, height: 214 } } });
    expect(pager.getAllByRole('imagebutton')).toHaveLength(3);
    fireEvent.press(pager.getByLabelText('Lash lift, 2 / 3'));
    expect(onOpen).toHaveBeenCalledWith(images, 1);

    const one = render(<TonalPhotoPager images={[images[0]]} name="Brow tint" wash="#EEEEEE" onOpen={onOpen} />);
    fireEvent(one.UNSAFE_root.find(withLayout), 'layout', { nativeEvent: { layout: { width: 268, height: 214 } } });
    expect(one.getByLabelText('Brow tint')).toBeTruthy();

    const hero = require('fs').readFileSync(require('path').join(__dirname, '..', 'features', 'providers', 'heroes', 'TonalHero.tsx'), 'utf8');
    expect(hero).not.toMatch(/SwipeBadge|tonalSwipe/);
  });
});
