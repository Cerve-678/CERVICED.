import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import {
  PlushAbout, PlushCells, PlushHero, PlushReviews, PlushSteps, PlushTagMe, PlushTitle,
  plushColours, plushFilled, plushFirstName, plushNameType, plushServiceInk, plushServiceSurface, PLUSH_NAME_LINE,
} from '../features/providers/heroes/PlushHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

describe('Plush (owner, 2026-12-17, after the fur-lettered "LASHED by …" Acuity page)', () => {
  it('has its own top, titles, policies, pills and Book, used by no other fixed style', () => {
    const plush = getPageStyle('plush');
    const own = { hero: 'plushTop', heading: 'plushPair', policies: 'plushCells', serviceLayout: 'plushPills', buttonShape: 'plushLink' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(plush[part as keyof typeof plush]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'plush')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(plush.barePage).toBe(true);
    expect(plush.aboutInHero).toBe(false);
    expect(plush.shortLineBoxes).toBe(true);
    expect(PAGE_STYLES.filter(s => s.plushPage).map(s => s.key)).toEqual(['plush']);
    expect(heroPhotoPickLimit(plush)).toBe(0);
    expect(policiesBringOwnSurface(plush)).toBe(true);
    expect(serviceCardSurface(plush, { card: '#0E0B0C', accent: '#F2A7C3', sheet: '#0E0B0C' })).toMatchObject({ backgroundColor: 'transparent', borderRadius: 28 });
  });

  it('opens near-black with a soft pink, as the page it is after', () => {
    expect(getPageStyle('plush').ownColours).toEqual({ backdrop: '#0E0B0C', card: '#0E0B0C', accent: '#F2A7C3', sheet: '#0E0B0C' });
  });

  it('runs About, hours and contact, services, policies, their lists, then reviews, as the mockup', () => {
    expect(resolveBlockOrder(null, getPageStyle('plush')).slice(0, 6)).toEqual(['about', 'hoursContact', 'services', 'policies', 'ownSections', 'reviews']);
  });

  it('finds the person after "by"', () => {
    expect(plushFirstName('Lashed by Zara Okafor')).toBe('Zara');
    expect(plushFirstName('Halo Lash & Brow')).toBe('Halo');
  });

  it('sets the whole name in thin capitals that fit the row, on two lines when it is long (owner, 2026-12-18)', () => {
    // A short name: one line, at most 40.
    expect(plushNameType('LASHED', 1000)).toMatchObject({ lines: ['LASHED'], size: 40 });
    const short = plushNameType('LASHED BY ZARA', 342);
    expect(short.lines).toEqual(['LASHED BY ZARA']);
    // A long one breaks near its middle.
    const long = plushNameType('THE EXTRAORDINARY LASH STUDIO', 342);
    expect(long.lines).toEqual(['THE EXTRAORDINARY', 'LASH STUDIO']);
    for (const type of [short, long]) {
      // Each line fits the row at Jost Light's real capital widths (0.592 on average) and its spacing.
      for (const line of type.lines) expect(line.length * (0.592 + 0.2) * type.size).toBeLessThanOrEqual(342);
      // Tall enough that a phone keeps the tops of the letters (Jost: 1.07 up, 0.375 down).
      expect(type.lineHeight / type.size).toBeGreaterThanOrEqual(1.445);
      expect(type.letterSpacing).toBeCloseTo(type.size * 0.2, 0);
    }
    expect(PLUSH_NAME_LINE).toBeGreaterThanOrEqual(1.445);
  });

  it('keeps the words in their colour readable on the page, dark or light', () => {
    for (const [accent, page] of [['#F2A7C3', '#0E0B0C'], ['#F2A7C3', '#F7F1EE'], ['#5A1030', '#0E0B0C']] as const) {
      const colours = plushColours(accent, page);
      expect(contrastRatio(colours.text, page)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onFur, colours.fur)).toBeGreaterThanOrEqual(3);
    }
  });

  it('fills the service pills and outlines them in turn, outlined first, with words that read on each', () => {
    expect([0, 1, 2, 3, 4, 5].map(plushFilled)).toEqual([false, true, true, false, false, true]);
    const filled = plushServiceSurface('#F2A7C3', '#0E0B0C', 1);
    expect(filled.backgroundColor).toBe('#F2A7C3');
    expect(contrastRatio(plushServiceInk('#F2A7C3', '#0E0B0C', 1, '#F6EEF1').text, filled.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    expect(plushServiceSurface('#F2A7C3', '#0E0B0C', 0).backgroundColor).toBe('#0E0B0C');
    expect(plushServiceInk('#F2A7C3', '#0E0B0C', 0, '#F6EEF1').text).toBe('#F6EEF1');
  });

  it('sets the top: welcome, the whole name in thin capitals in their colour, where they are, and reads the whole name', () => {
    const hero = render(
      <PlushHero name="Lashed by Zara" location="Hackney, London" heroSub="#C4B5BB" accent="#F2A7C3" page="#0E0B0C" tick={null} details={null} pickedNameStyle={null} />,
    );
    expect(hero.getByText('WELCOME TO MY BOOKING PAGE')).toBeTruthy();
    const nameText = hero.getByText('LASHED BY ZARA');
    expect(nameText).toHaveStyle({ fontFamily: 'Jost-Light', color: plushColours('#F2A7C3', '#0E0B0C').text });
    expect(hero.getByText('HACKNEY, LONDON')).toBeTruthy();
    expect(hero.getByLabelText('Lashed by Zara')).toBeTruthy();
  });

  it('titles in light capitals with the last word in their colour, and a renamed section all light', () => {
    const title = render(<PlushTitle section="policies" custom={null} title="Policies" ink="#F6EEF1" accent="#F2A7C3" />);
    expect(title.getByText('POLICIES')).toHaveStyle({ color: '#F2A7C3' });
    expect(title.getByLabelText('Policies')).toBeTruthy();
    const own = render(<PlushTitle section="policies" custom="The rules" title="The rules" ink="#F6EEF1" accent="#F2A7C3" />);
    expect(own.getByText('THE RULES')).toBeTruthy();
  });

  it('puts About beside their portrait under MEET <name>, signed Yours, <name>', () => {
    const colours = plushColours('#F2A7C3', '#0E0B0C');
    const about = render(<PlushAbout uri="me" name="Lashed by Zara" ink="#F6EEF1" colours={colours}><Text>Come in, lie back.</Text></PlushAbout>);
    expect(about.getByText('ZARA')).toBeTruthy();
    expect(about.getByText('Yours, Zara')).toBeTruthy();
    expect(about.getByText('Come in, lie back.')).toBeTruthy();
    expect(about.getByLabelText('Photo of Lashed by Zara')).toBeTruthy();
    const alone = render(<PlushAbout uri={null} name="Zara" ink="#F6EEF1" colours={colours}><></></PlushAbout>);
    expect(alone.queryByLabelText('Photo of Zara')).toBeNull();
  });

  it('keeps every policy, in boxes three across', () => {
    const cells = render(
      <PlushCells
        rows={[
          { label: 'Deposit', value: '£15 to book', icon: 'card-outline' },
          { label: 'Late', value: '10 minutes grace', icon: 'time-outline' },
          { label: 'Cancelling', value: '48 hours notice', icon: 'close-outline' },
          { label: 'No-shows', value: 'Full price', icon: 'close-circle-outline' },
        ]}
        ink="#F6EEF1"
        sub="#C4B5BB"
        colours={plushColours('#F2A7C3', '#0E0B0C')}
      />,
    );
    for (const label of ['DEPOSIT', 'LATE', 'CANCELLING', 'NO-SHOWS']) expect(cells.getByText(label)).toBeTruthy();
  });

  it('numbers their own short list', () => {
    const steps = render(<PlushSteps items={['Clean lashes', 'No guests']} ink="#F6EEF1" colours={plushColours('#F2A7C3', '#0E0B0C')} />);
    expect(steps.getByText('1')).toBeTruthy();
    expect(steps.getByText('2')).toBeTruthy();
    expect(steps.getByText('NO GUESTS')).toBeTruthy();
  });

  it('shows four reviews and offers the rest', () => {
    const onSeeAll = jest.fn();
    const reviews = Array.from({ length: 5 }, (_, i) => ({ id: `r${i}`, name: `Client ${i}`, rating: 5, comment: `Lovely ${i}`, date: '' }));
    const list = render(
      <PlushReviews reviews={reviews} loading={false} ink="#F6EEF1" sub="#C4B5BB" colours={plushColours('#F2A7C3', '#0E0B0C')} onSeeAll={onSeeAll} title="Reviews" custom={null} />,
    );
    expect(list.getByText('"Lovely 0"')).toBeTruthy();
    expect(list.queryByText('"Lovely 4"')).toBeNull();
    fireEvent.press(list.getByText('SEE ALL 5'));
    expect(onSeeAll).toHaveBeenCalled();
  });

  it('ends on Tag me with their Instagram', () => {
    const onInstagram = jest.fn();
    const tag = render(<PlushTagMe photoUri="a" handle="lashedbyzara" ink="#F6EEF1" sub="#C4B5BB" colours={plushColours('#F2A7C3', '#0E0B0C')} onInstagram={onInstagram} />);
    expect(tag.getByText('@LASHEDBYZARA')).toBeTruthy();
    fireEvent.press(tag.getByLabelText('Instagram: @lashedbyzara'));
    expect(onInstagram).toHaveBeenCalled();
  });
});
