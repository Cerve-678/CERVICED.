import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit, heroPhotoSlotAspect } from '../constants/pageStyles';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, StyledPolicyList, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { MosaicHero, MosaicTable, mosaicAboutSize, mosaicDays, mosaicHours, mosaicInitials, mosaicTiles, mosaicTopLine } from '../features/providers/heroes/MosaicHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#8C6E5F',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('mosaic'),
});

describe('Mosaic (owner, 2026-12-14, after stylezbyjordy.as.me)', () => {
  it('has its own top, titles, table, tiles and Book, used by no other fixed style', () => {
    const mosaic = getPageStyle('mosaic');
    const own = { hero: 'mosaicAbout', heading: 'mosaicCaps', policies: 'mosaicTable', serviceLayout: 'mosaicTiles', buttonShape: 'mosaicBox' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(mosaic[part as keyof typeof mosaic]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'mosaic')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(mosaic.barePage).toBe(true);
    expect(mosaic.aboutInHero).toBe(true);
    expect(PAGE_STYLES.filter(s => s.mosaicPage).map(s => s.key)).toEqual(['mosaic']);
    expect(heroPhotoPickLimit(mosaic)).toBe(3);
    expect(heroPhotoSlotAspect('mosaicAbout', 0, 3)).toBeCloseTo(1.1);
    expect(heroPhotoSlotAspect('mosaicAbout', 2, 3)).toBe(1);
    expect(policiesBringOwnSurface(mosaic)).toBe(true);
    expect(serviceCardSurface(mosaic, { card: '#FFFFFF', accent: '#8C6E5F', sheet: '#E8E5E0' })).toMatchObject({ backgroundColor: 'transparent', borderRadius: 0 });
  });

  it('runs the policies, then the contact and hours, then the services, as the page it is after', () => {
    expect(resolveBlockOrder(null, getPageStyle('mosaic')).slice(0, 4)).toEqual(['about', 'policies', 'hoursContact', 'services']);
  });

  it('sets the portrait beside the About when there is one, else the third photo', () => {
    expect(mosaicTiles(['a', 'b', 'c'], 'me')).toEqual({ top: ['a', 'b'], side: 'me', sideIsPortrait: true });
    expect(mosaicTiles(['a', 'b', 'c'], null)).toEqual({ top: ['a', 'b'], side: 'c', sideIsPortrait: false });
    expect(mosaicTiles([], null)).toEqual({ top: [], side: null, sideIsPortrait: false });
  });

  it('writes the name and area over the photos, and sizes ABOUT to its square', () => {
    expect(mosaicTopLine('Halo Lash & Brow', 'Hackney')).toBe('Halo Lash & Brow · Hackney');
    expect(mosaicTopLine('Halo', ' ')).toBe('Halo');
    expect(mosaicAboutSize(0)).toBe(34);
    expect(mosaicAboutSize(195)).toBeGreaterThan(40);
    expect(mosaicAboutSize(1000)).toBe(58);
  });

  it('shows ABOUT, the name and their words in the square, or what they do with no About', () => {
    const withAbout = render(
      <MosaicHero name="Halo" kicker="Lashes · Brows" location="Hackney" heroText="#111111" heroSub="#555555" photoUris={['a', 'b', 'c']} about={<Text>Hi, I'm Amara.</Text>} tick={null} details={null} />,
    );
    expect(withAbout.getByText('ABOUT')).toBeTruthy();
    expect(withAbout.getByText("Hi, I'm Amara.")).toBeTruthy();
    expect(withAbout.getByLabelText('Halo')).toBeTruthy();
    const without = render(
      <MosaicHero name="Halo" kicker="Lashes · Brows" location="" heroText="#111111" heroSub="#555555" photoUris={[]} about={null} tick={null} details={null} />,
    );
    expect(without.getByText('LASHES · BROWS')).toBeTruthy();
  });

  it('opens a way in from its cell, and keeps every policy in the table', () => {
    const onPress = jest.fn();
    const table = render(
      <MosaicTable cells={[{ key: 'm', label: 'Contact', lines: ['Message'], onPress }, { key: 'h', label: 'Hours', lines: ['Tue – Sat: 9am – 7pm'] }]} ink="#111111" sub="#555555" rule="#999999" />,
    );
    expect(table.getByText('CONTACT')).toBeTruthy();
    fireEvent.press(table.getByLabelText('Contact: Message'));
    expect(onPress).toHaveBeenCalled();
    const policies = render(
      <StyledPolicyList rows={[{ label: 'Deposit', value: '£15 to book', icon: 'card-outline' }, { label: 'Late', value: '10 minutes grace', icon: 'time-outline' }]} palette={palette('#E8E5E0')} ink={{ text: '#111111', sub: '#555555' }} />,
    );
    expect(policies.getByText('DEPOSIT')).toBeTruthy();
    expect(policies.getByText('10 minutes grace')).toBeTruthy();
  });

  it('titles a section in thin capitals, readers hearing the plain title', () => {
    const policies = render(<PageSectionHeading section="policies" palette={palette('#E8E5E0')} />);
    expect(policies.getByText('BOOKING POLICIES')).toBeTruthy();
    expect(policies.getByLabelText('Policies')).toBeTruthy();
    const services = render(<PageSectionHeading section="services" palette={palette('#E8E5E0')} />);
    expect(services.getByText('SERVICES')).toBeTruthy();
  });
});

describe('Mosaic opening hours', () => {
  it('fits a run of days and its hours on one short line', () => {
    expect(mosaicDays('Tuesday – Wednesday')).toBe('Tue–Wed');
    expect(mosaicDays('Monday')).toBe('Mon');
    expect(mosaicHours('10:00am - 6:00pm')).toBe('10am–6pm');
    expect(mosaicHours('9:30am - 4:00pm')).toBe('9:30am–4pm');
  });
});

describe('Mosaic service tiles with no photo', () => {
  it("show the service's initials, passing over & and the like", () => {
    expect(mosaicInitials('Classic full set')).toBe('CF');
    expect(mosaicInitials('Tint & shape')).toBe('TS');
    expect(mosaicInitials('Brows')).toBe('B');
    expect(mosaicInitials('  ')).toBe('');
  });
});
