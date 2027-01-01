import React from 'react';
import { render } from '@testing-library/react-native';
import { getPageStyle } from '../constants/pageStyles';
import { StyleSheet, View } from 'react-native';
import { PageSectionHeading, barePageLineAccent, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { contrastRatio } from '../constants/providerThemes';
import { ProfileHeroLayout } from '../features/providers/ProfileHero';
import { ProviderContactSection, ProviderOpeningHoursSection, ProviderOwnSections, ProviderPortfolioSection } from '../features/providers/ProviderProfileSections';
import { normalizeOwnSections } from '../features/providers/ownSections';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#8E5664',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('outline'),
});

describe('Outline\'s tabbed titles', () => {
  it('writes the lead in handwriting and the rest in tall capitals, in a box filled with the page colour', () => {
    const root = render(<PageSectionHeading section="services" palette={palette('#F5EEE9')} />);
    const lead = root.getByText('The');
    const caps = root.getByText('SERVICES');
    // The handwriting gets room round its loops (withScriptRoom), so its style is nested.
    expect(StyleSheet.flatten(lead.props['style'])).toMatchObject({ fontFamily: 'MrsSaintDelafield-Regular' });
    expect(caps.props['style']).toEqual(expect.arrayContaining([expect.objectContaining({ fontFamily: 'LeagueGothic-Regular' })]));
    const box = root.getByLabelText('Services');
    expect(box.props['style']).toEqual(expect.arrayContaining([expect.objectContaining({ backgroundColor: '#F5EEE9' })]));
  });

  it('puts the capitals first on Policies, as "BOOKING Policies"', () => {
    const root = render(<PageSectionHeading section="policies" palette={palette('#201A1B')} />);
    const caps = root.getByText('BOOKING');
    const script = root.getByText('Policies');
    const row = root.getByLabelText('Policies');
    const order = (row.props['children'] as React.ReactElement[]).filter(Boolean).map(child => (child.props as { children: string }).children);
    expect(order).toEqual([caps.props['children'], script.props['children']]);
  });

  it('sets Contact and Opening hours smaller, as they always share the width side by side', () => {
    const hours = render(<PageSectionHeading section="hours" palette={palette('#F5EEE9')} />).getByText('HOURS');
    const services = render(<PageSectionHeading section="services" palette={palette('#F5EEE9')} />).getByText('SERVICES');
    const size = (t: { props: Record<string, unknown> }) => (StyleSheet.flatten(t.props['style'] as never) as { fontSize: number }).fontSize;
    expect(size(hours)).toBeLessThan(size(services));
  });

  it('shrinks a long title to one line inside its box rather than spilling past it', () => {
    const root = render(<PageSectionHeading section="hours" palette={palette('#F5EEE9')} />);
    for (const text of [root.getByText('Opening'), root.getByText('HOURS')]) {
      expect(text.props['numberOfLines']).toBe(1);
      expect(text.props['adjustsFontSizeToFit']).toBe(true);
    }
  });
});

describe('Outline\'s glowing welcome top', () => {
  it('puts the glowing logo beside a welcome, the first word handwritten over the rest in capitals, and the area', () => {
    const root = render(
      <ProfileHeroLayout
        pageStyle={getPageStyle('outline')}
        name="Mia Lashes" kicker="" location="Muswell Hill, London"
        heroText="#111111" heroSub="#555555" heroIsDark={false}
        renderLogo={() => <View testID="logo" />}
        renderName={() => null}
        meta={null} details={null} about={null}
        accent="#8E5664" heroColour="#F5EEE9" cardColour="#FFFFFF"
      />,
    );
    expect(root.getByText('WELCOME TO MY PAGE')).toBeTruthy();
    expect(root.getByText('Mia')).toBeTruthy();
    expect(root.getByText('LASHES')).toBeTruthy();
    expect(root.getByText('Muswell Hill, London')).toBeTruthy();
    expect(root.getByTestId('outline-logo-glow')).toBeTruthy();
    expect(root.getByTestId('logo')).toBeTruthy();
  });
});

describe('Outline\'s short lists as little boxes', () => {

  it('draws a short Key Information list as boxes on Outline', () => {
    const sections = normalizeOwnSections({ keyInfo: 'No makeup\nArrive on time\nDress comfy' });
    const root = render(<ProviderOwnSections sections={sections} palette={palette('#F5EEE9')} providerName="Mia" />);
    expect(root.getAllByTestId('short-line-box')).toHaveLength(3);
    expect(root.getByText('Arrive on time')).toBeTruthy();
  });

  it('keeps writing as text on Outline, and a list as text on any other style', () => {
    const writing = normalizeOwnSections({ keyInfo: 'Please arrive with clean lashes and no mascara so we can start on time.' });
    expect(render(<ProviderOwnSections sections={writing} palette={palette('#F5EEE9')} providerName="Mia" />).queryAllByTestId('short-line-box')).toHaveLength(0);
    const list = normalizeOwnSections({ keyInfo: 'No makeup\nArrive on time' });
    const classic = { ...palette('#F5EEE9'), pageStyle: getPageStyle('classic') };
    expect(render(<ProviderOwnSections sections={list} palette={classic} providerName="Mia" />).queryAllByTestId('short-line-box')).toHaveLength(0);
  });
});

describe('Outline\'s fine lines', () => {
  it('lift a black accent until the frames, boxes and circles read on a black page', () => {
    const line = barePageLineAccent(getPageStyle('outline'), '#000000', '#000000');
    expect(contrastRatio(line, '#000000')).toBeGreaterThanOrEqual(3);
  });
});

describe('Outline\'s opening hours in the half-width frame', () => {
  const day = (dayOfWeek: number, label: string, hours: string | null) => ({ dayOfWeek, label, isOpen: hours !== null, hours });
  const week = [
    day(1, 'Monday', '10:00am - 6:00pm'), day(2, 'Tuesday', '10:00am - 6:00pm'), day(3, 'Wednesday', '10:00am - 6:00pm'),
    day(4, 'Thursday', '10:00am - 6:00pm'), day(5, 'Friday', '10:00am - 6:00pm'), day(6, 'Saturday', '9:00am - 4:00pm'), day(0, 'Sunday', null),
  ];

  it('folds days with the same hours together, so a row fits a half-width frame', () => {
    const root = render(<ProviderOpeningHoursSection openingHours={week} palette={palette('#F5EEE9')} compact />);
    expect(root.getByText('Monday – Friday')).toBeTruthy();
    expect(root.getAllByText('10:00am - 6:00pm')).toHaveLength(1);
  });

  it('keeps its half of the pair while the hours are loading', () => {
    const root = render(<ProviderOpeningHoursSection openingHours={null} loading palette={palette('#F5EEE9')} compact sectionStyle={{ flex: 1 }} />);
    const card = root.toJSON();
    if (!card || Array.isArray(card)) throw new Error('expected one loading card');
    expect(StyleSheet.flatten(card.props['style'])).toEqual(expect.objectContaining({ flex: 1 }));
  });
});

describe('Outline\'s contact in the half-width frame', () => {
  it('puts each value under its label, so a long handle has the frame\'s full width', () => {
    const root = render(
      <ProviderContactSection
        contact={{ location: 'Hackney, London', locationMapUrl: null, phone: '', whatsapp: '', email: '', instagram: 'halo.lashandbrow', website: '', tiktok: '' }}
        palette={palette('#F5EEE9')} compact
        onOpenLink={() => {}} onOpenPublicLink={() => {}} onGetInTouch={() => {}}
      />,
    );
    const value = root.getByText('@halo.lashandbrow ›');
    expect(value.props['numberOfLines']).toBe(2);
  });
});

describe('Outline\'s photos title', () => {
  it('has the whole row, so its box is never squeezed beside "See all"', () => {
    const items = [1, 2, 3, 4, 5].map(n => ({ id: `p${n}`, image_url: `p${n}.jpg` })) as never;
    const root = render(<ProviderPortfolioSection items={items} palette={palette('#F5EEE9')} onOpenImage={() => {}} />);
    const wrap = root.getByTestId('portfolio-styled-heading');
    expect(StyleSheet.flatten(wrap.props['style'])).toEqual(expect.objectContaining({ flexGrow: 1 }));
  });

  it('leaves a small gap between its box and the photos', () => {
    const items = [1, 2].map(n => ({ id: `p${n}`, image_url: `p${n}.jpg` })) as never;
    const root = render(<ProviderPortfolioSection items={items} palette={palette('#F5EEE9')} onOpenImage={() => {}} />);
    expect(StyleSheet.flatten(root.getByTestId('portfolio-styled-heading').props['style'])).toEqual(expect.objectContaining({ marginBottom: 12 }));
  });
});
