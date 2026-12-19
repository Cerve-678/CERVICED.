import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import {
  AfterglowAbout, AfterglowHero, AfterglowPolicies, AfterglowThankYou, AfterglowTitle, AfterglowWork, afterglowColours, afterglowTitleParts,
} from '../features/providers/heroes/AfterglowHero';
import {
  afterglowHeavyType, afterglowHeavyWidth, afterglowIsPerson, afterglowLower, afterglowName, afterglowPerson, afterglowScriptSize, afterglowScriptWidth,
} from '../features/providers/heroes/afterglowType';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const COCOA = afterglowColours('#D6C09A', '#463731');
const ROOM = 350;

// The glowing handwriting is drawn in layers, so its words are on screen more
// than once; the ones screen readers skip are still found here.
const all = { includeHiddenElements: true };

describe('Afterglow (owner, 2026-12-19, after the cocoa Acuity page with glowing handwriting)', () => {
  it('has its own top, titles, policies, cards, Book and photo row, used by no other fixed style', () => {
    const style = getPageStyle('afterglow');
    const own = { hero: 'afterglowTop', heading: 'afterglowPair', policies: 'afterglowPlain', serviceLayout: 'afterglowCards', buttonShape: 'afterglowPill', photoLayout: 'tiltCards' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'afterglow')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.afterglowPage).map(s => s.key)).toEqual(['afterglow']);
    expect(heroPhotoPickLimit(style)).toBe(0);
    expect(policiesBringOwnSurface(style)).toBe(true);
    expect(serviceCardSurface(style, { card: '#4E403A', accent: '#D6C09A', sheet: '#463731' })).toMatchObject({ borderWidth: 0, backgroundColor: COCOA.card });
  });

  it('opens cocoa with a tan, as the page it is after', () => {
    expect(getPageStyle('afterglow').ownColours).toEqual({ backdrop: '#463731', card: '#4E403A', accent: '#D6C09A', sheet: '#463731' });
  });

  it('runs About, services, work, policies, then hours and contact, as the mockup', () => {
    expect(resolveBlockOrder(null, getPageStyle('afterglow')).slice(0, 5)).toEqual(['about', 'services', 'photos', 'policies', 'hoursContact']);
  });

  it.each([
    ['Glazed by Nia', { heavy: 'Glazed', script: 'by Nia', person: false }],
    ['Minks BY Fifii', { heavy: 'Minks', script: 'BY Fifii', person: false }],
    ['The Nail Room', { heavy: 'The Nail', script: 'Room', person: false }],
    ['Luxe Lashes', { heavy: 'Luxe', script: 'Lashes', person: false }],
    ['Halo Lash & Brow', { heavy: 'Halo Lash', script: '& Brow', person: false }],
    ['Reeslashess', { heavy: 'Reeslashess', script: 'nails', person: false }],
    ['Amara Okafor', { heavy: 'Amara Okafor', script: 'nails', person: true }],
    ['  Zoë   O’Neill ', { heavy: 'Zoë O’Neill', script: 'nails', person: true }],
  ])('splits "%s" as the owner chose', (name, split) => {
    expect(afterglowName(name, 'nails')).toEqual(split);
  });

  it('knows a person from a business', () => {
    expect(afterglowIsPerson('Amara Okafor')).toBe(true);
    expect(afterglowIsPerson("Nia's Place")).toBe(false);
    expect(afterglowIsPerson('Skin Studio')).toBe(false);
    expect(afterglowIsPerson('24 Looks')).toBe(false);
    expect(afterglowPerson('Glazed by Nia')).toBe('Nia');
    expect(afterglowPerson('Amara Okafor')).toBe('Amara');
    expect(afterglowPerson('The Nail Room')).toBeNull();
    expect(afterglowPerson('Reeslashess')).toBeNull();
  });

  it('fits every name to the screen, over two lines when one would be small', () => {
    expect(afterglowHeavyType('ife', ROOM)).toEqual({ lines: ['ife'], size: 118 });
    expect(afterglowHeavyType('the hair and beauty', ROOM).lines).toHaveLength(2);
    for (const name of ['glazed', 'extraordinarily', 'the hair and beauty', 'amara okafor', 'm', '24looks']) {
      const { lines, size } = afterglowHeavyType(name, ROOM);
      for (const line of lines) expect(afterglowHeavyWidth(line, size)).toBeLessThanOrEqual(ROOM);
      expect(size).toBeGreaterThan(30);
    }
    for (const script of ['by Nia', 'hair & makeup artist', 'lash artist', 'Aesthetics']) {
      expect(afterglowScriptWidth(script, afterglowScriptSize(script, 118, ROOM))).toBeLessThanOrEqual(ROOM);
    }
  });

  it('lowers their words but keeps a treatment written in capitals', () => {
    expect(afterglowLower('BIAB Infill')).toBe('BIAB infill');
    expect(afterglowLower('LED Facial')).toBe('LED facial');
    expect(afterglowLower('FULL SET')).toBe('full set');
  });

  it('keeps the words readable and the two parts of a name apart, whatever their colour', () => {
    for (const page of ['#463731', '#171615', '#F4ECE1', '#FFFFFF', '#8E2F45', '#F3C6D3']) {
      for (const accent of ['#D6C09A', '#FFFFFF', '#141312', '#8E2F45', '#F3C6D3', '#A05E1C', '#2F5D8A']) {
        const colours = afterglowColours(accent, page);
        expect(contrastRatio(colours.heavy, colours.ground)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(colours.script, colours.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.heavy, colours.script)).toBeGreaterThanOrEqual(1.2);
        expect(contrastRatio(colours.ink, colours.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.soft, colours.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.heavy, colours.card)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.onHeavy, colours.heavy)).toBeGreaterThanOrEqual(4.4);
      }
    }
  });

  it('opens with the welcome, the split name, what they do and where, and Book', () => {
    const onBookNow = jest.fn();
    const hero = render(<AfterglowHero name="Glazed by Nia" phrase="Nails" kicker="NAILS" location="Croydon, South London" accent="#D6C09A" page="#463731" onBookNow={onBookNow} tick={null} details={null} pickedNameStyle={null} />);
    expect(hero.getByText('Welcome to my booking page')).toBeTruthy();
    expect(hero.getByText('glazed')).toHaveStyle({ fontFamily: 'LeagueSpartan-ExtraBold' });
    expect(hero.getAllByText('by Nia', all).length).toBeGreaterThan(0);
    expect(hero.getByLabelText('Glazed by Nia')).toBeTruthy();
    expect(hero.getByText('Nails | Croydon, South London')).toBeTruthy();
    fireEvent.press(hero.getByText('Book'));
    expect(onBookNow).toHaveBeenCalled();
  });

  it('has no Book where nothing can be booked, and keeps a person whole over what they do', () => {
    const hero = render(<AfterglowHero name="Amara Okafor" phrase="Nails" kicker="NAILS" location="" accent="#D6C09A" page="#463731" tick={null} details={null} pickedNameStyle={null} />);
    expect(hero.queryByText('Book')).toBeNull();
    expect(hero.getByText('Amara')).toBeTruthy();
    expect(hero.getByText('Okafor')).toBeTruthy();
    expect(hero.getAllByText('nail artist', all).length).toBeGreaterThan(0);
  });

  it('sets titles in the pair, and a renamed section in its own words', () => {
    expect(afterglowTitleParts('policies', null)).toEqual(['booking', 'policies']);
    expect(afterglowTitleParts('faq', 'Ask Me Anything')).toEqual(['ask me', 'Anything']);
    expect(afterglowTitleParts('faq', 'FAQ')).toEqual(['FAQ', '']);
    const title = render(<AfterglowTitle section="services" custom={null} title="Services" colours={COCOA} />);
    expect(title.getByText('my')).toBeTruthy();
    expect(title.getByLabelText('Services')).toBeTruthy();
  });

  it('meets the person beside their portrait and signs it, and says "about me" for a business', () => {
    const about = render(<AfterglowAbout uri="me" name="Glazed by Nia" colours={COCOA}><Text>Hi, I'm Nia.</Text></AfterglowAbout>);
    expect(about.getByLabelText('Meet Nia')).toBeTruthy();
    expect(about.getByLabelText('Photo of Glazed by Nia')).toBeTruthy();
    expect(about.getAllByText('love, Nia', all).length).toBeGreaterThan(0);
    const business = render(<AfterglowAbout uri={null} name="The Nail Room" colours={COCOA}><></></AfterglowAbout>);
    expect(business.getByText('about')).toBeTruthy();
    expect(business.queryAllByText(/love,/, all)).toHaveLength(0);
    expect(business.queryByLabelText('Photo of The Nail Room')).toBeNull();
  });

  it('lists every policy with its notes', () => {
    const list = render(<AfterglowPolicies rows={[{ label: 'Deposit', value: '£20 when you book' }, { label: 'Running late', value: '15 minutes grace', notes: ['After that we may rebook'] }]} colours={COCOA} />);
    expect(list.getByText('running late')).toBeTruthy();
    expect(list.getByText('£20 when you book')).toBeTruthy();
    expect(list.getByText('After that we may rebook')).toBeTruthy();
  });

  it('opens the photo that was tapped', () => {
    const onOpen = jest.fn();
    const work = render(<AfterglowWork photos={[{ id: 'a', uri: 'a', caption: null }, { id: 'b', uri: 'b', caption: 'Chrome set' }]} colours={COCOA} onOpen={onOpen} />);
    fireEvent.press(work.getByLabelText('Chrome set'));
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it('ends on thank you, and asks to be tagged only with an Instagram', () => {
    const onInstagram = jest.fn();
    const thanks = render(<AfterglowThankYou handle="glazedbynia" colours={COCOA} onInstagram={onInstagram} />);
    expect(thanks.getByLabelText('thank you')).toBeTruthy();
    fireEvent.press(thanks.getByText('Tag me in your photos, @glazedbynia'));
    expect(onInstagram).toHaveBeenCalled();
    expect(render(<AfterglowThankYou handle="" colours={COCOA} onInstagram={onInstagram} />).queryByText(/Tag me/)).toBeNull();
  });
});
