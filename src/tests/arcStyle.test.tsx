import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { wantsSectionLinks } from '../features/providers/page/jumpTargets';
import {
  ARC_PHOTO_LIMIT,
  ArcGhostName,
  ArcHoursTrack,
  ArcQuestions,
  arcDay,
  arcLede,
  arcNameLines,
  ARC_NAME_PITCH,
  ARC_NAME_SPACING,
  arcPhotoPlaces,
} from '../features/providers/heroes/ArcHero';
import { antonStackLine, antonWidth } from '../features/providers/heroes/antonFit';
import { ARC_PLAN_PADDING, ARC_PLAN_TALL } from '../features/providers/page/ProviderPageServices';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#F6C9D5',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('arc'),
});

describe('Arc (owner, 2026-12-09, after the Pixel Rebels site)', () => {
  it('has its own top, titles, policies, plan cards, photo arc and Book pill, used by no other fixed style', () => {
    const arc = getPageStyle('arc');
    const own = { hero: 'arcTop', heading: 'arcCaps', policies: 'arcQuestions', serviceLayout: 'arcPlans', buttonShape: 'arcPill', photoLayout: 'arc', pagePattern: 'columns' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(arc[part as keyof typeof arc]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'arc')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(arc.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.arcPage).map(s => s.key)).toEqual(['arc']);
    expect(wantsSectionLinks(arc)).toBe(true);
    expect(policiesBringOwnSurface(arc)).toBe(true);
    expect(serviceCardSurface(arc, { card: '#FFFFFF', accent: '#F6C9D5', sheet: '#F2F0EE' })).toMatchObject({ backgroundColor: '#FFFFFF', borderWidth: 1, borderRadius: 8 });
  });

  it('sets the name on two even lines when it has two words or more', () => {
    expect(arcNameLines('HALO LASH', 354).lines).toEqual(['HALO', 'LASH']);
    expect(arcNameLines('HALO LASH & BROW', 354).lines).toEqual(['HALO LASH', '& BROW']);
    expect(arcNameLines('HALO', 354).lines).toEqual(['HALO']);
    expect(arcNameLines('HALO', 354).size).toBeLessThanOrEqual(84);
  });

  it('writes what they do, then where, from their own details', () => {
    expect(arcLede('Lashes & brows', 'Hackney, London')).toBe('Lashes & brows. Based in Hackney, London');
    expect(arcLede('', 'Hackney')).toBe('Based in Hackney');
    expect(arcLede('Nails', '')).toBe('Nails.');
  });

  it('fans the work along a curve, the middle photo highest and upright', () => {
    const places = arcPhotoPlaces(5, 354);
    expect(places).toHaveLength(5);
    expect(places[2]!.angle).toBe(0);
    expect(places[0]!.angle).toBeLessThan(0);
    expect(places[4]!.angle).toBeGreaterThan(0);
    expect(places[2]!.top).toBeLessThan(places[0]!.top);
    expect(arcPhotoPlaces(20, 354)).toHaveLength(ARC_PHOTO_LIMIT);
    expect(arcPhotoPlaces(0, 354)).toEqual([]);
  });

  it('fits a name with wide letters inside the page instead of running off it (owner, 2026-12-09)', () => {
    for (const name of ['MWAH MAKEUP', 'WOW BROWS & LASHES MANCHESTER', 'MMMMMMMMMMMM']) {
      const { lines, size } = arcNameLines(name, 358);
      // iOS also spaces after the last letter, so count one more gap than antonWidth does.
      for (const line of lines) expect(antonWidth(line, size, ARC_NAME_SPACING) + ARC_NAME_SPACING).toBeLessThanOrEqual(358);
    }
  });

  it('spaces the letters of the name a little apart (owner, 2026-12-09)', () => {
    expect(ARC_NAME_SPACING).toBeGreaterThan(0);
  });

  it('leaves a little air between the lines of a two-line name (owner, 2026-12-10)', () => {
    // Anton's capitals are 0.859 of the size tall; the gap is what the pitch leaves over.
    expect(ARC_NAME_PITCH - 0.859).toBeGreaterThanOrEqual(0.15);
  });

  it("gives each line of the name Anton's full height, so the tops of its capitals are never cut", () => {
    const line = antonStackLine(80, 0.94);
    expect(line.lineHeight).toBeGreaterThanOrEqual(Math.round(80 * 1.5));
    // What each line takes up is the pitch it's set at.
    expect(line.lineHeight + line.marginTop + line.marginBottom).toBe(Math.round(80 * 0.94));
  });

  it("gives the name at the foot of the page Anton's full height, so its capitals aren't cut off at the top on iPhone", () => {
    // Owner, 2026-12-11: "the very bottom business name is cut off at the top".
    // On iOS a line shorter than Anton's own (capitals 1760/2048 of the size,
    // descent 674/2048) sits its baseline at the line's foot less the descent,
    // and the tops of the capitals fall above the line and are cut.
    const foot = render(<ArcGhostName name="Halo Lash" ink="#111111" />);
    const wrap = foot.UNSAFE_root.findAll(node => typeof node.props['onLayout'] === 'function')[0]!;
    fireEvent(wrap, 'layout', { nativeEvent: { layout: { width: 390, height: 120, x: 0, y: 0 } } });
    const [style] = foot.UNSAFE_root.findAllByType(Text)
      .map(node => StyleSheet.flatten(node.props['style'] as StyleProp<TextStyle>) ?? {})
      .filter(s => s.fontFamily === 'Anton-Regular' && typeof s.fontSize === 'number');
    expect(style).toBeDefined();
    expect((style!.lineHeight ?? 0) / style!.fontSize!).toBeGreaterThanOrEqual((1760 + 674) / 2048);
  });

  it('stands each plan card taller than wide, with room inside (owner, 2026-12-11: "a bit bigger")', () => {
    expect(ARC_PLAN_TALL).toBeGreaterThanOrEqual(1.3);
    expect(ARC_PLAN_PADDING).toBeGreaterThan(8);
  });

  it('shows the hours as a track of days, the closed ones saying so', () => {
    expect(arcDay('Wednesday')).toBe('WED');
    const root = render(
      <ArcHoursTrack
        days={[
          { dayOfWeek: 1, label: 'Monday', isOpen: false, hours: null },
          { dayOfWeek: 2, label: 'Tuesday', isOpen: true, hours: '10:00am - 6:00pm' },
        ] as never}
        ink="#111111"
        sub="#555555"
        accent="#C2577A"
        closedLabel="Closed"
      />,
    );
    expect(root.getByText('MON')).toBeTruthy();
    expect(root.getByText('Closed')).toBeTruthy();
    expect(root.getByText('10:00am\n6:00pm')).toBeTruthy();
  });

  it('opens one policy at a time, the first to start', () => {
    const root = render(
      <ArcQuestions
        title="Policies"
        rows={[{ label: 'Deposit', value: '£15 when you book' }, { label: 'Cancellation', value: '48 hours notice' }]}
        ink="#111111"
        sub="#555555"
      />,
    );
    expect(root.getByText('£15 when you book')).toBeTruthy();
    expect(root.queryByText('48 hours notice')).toBeNull();
    fireEvent.press(root.getByText('CANCELLATION'));
    expect(root.getByText('48 hours notice')).toBeTruthy();
    expect(root.queryByText('£15 when you book')).toBeNull();
  });

  it('titles a section in centred capitals, and leaves Policies to sit beside its questions', () => {
    const services = render(<PageSectionHeading section="services" palette={palette('#F2F0EE')} />);
    expect(services.getByText('SERVICES')).toBeTruthy();
    expect(services.getByLabelText('Services')).toBeTruthy();
    const policies = render(<PageSectionHeading section="policies" palette={palette('#F2F0EE')} />);
    expect(policies.queryByText('POLICIES')).toBeNull();
    expect(policies.getByLabelText('Policies')).toBeTruthy();
  });
});
