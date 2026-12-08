import React from 'react';
import { render } from '@testing-library/react-native';
import { getPageStyle } from '../constants/pageStyles';
import { View } from 'react-native';
import { PageSectionHeading, barePageLineAccent, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { contrastRatio } from '../constants/providerThemes';
import { ProfileHeroLayout } from '../features/providers/ProfileHero';
import { ProviderOwnSections } from '../features/providers/ProviderProfileSections';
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
    expect(lead.props['style']).toEqual(expect.arrayContaining([expect.objectContaining({ fontFamily: 'MrsSaintDelafield-Regular' })]));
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
