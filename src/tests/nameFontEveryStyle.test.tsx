// Pins the Business Name Font on every page style (owner, 2026-12-24: "allow
// font change for all templates for business name"). Every style that letters
// the name in its own face keeps it while the font is on Classic, and draws
// the name in the picked font once another is picked; the few that letter it
// in the Business Name Font from the start (Cover, Classic, ...) go on doing so.
import React from 'react';
import { Text, View } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Text as SvgText } from 'react-native-svg';

import { PAGE_STYLES, withTitleFont } from '../constants/pageStyles';
import { resolveProviderFontFamily } from '../constants/providerFonts';
import { ProfileHeroLayout, heroLettersInBrandFont, pickedNameFont } from '../features/providers/ProfileHero';

// No top letters its name in Syne of its own, so finding it means the pick showed.
const PICKED = 'syne';
const PICKED_FACE = resolveProviderFontFamily(PICKED);

/** Every face drawn in the top, from text styles and SVG lettering alike. */
function facesIn(style: (typeof PAGE_STYLES)[number], picked: string | null): Set<string> {
  const view = render(
    <ProfileHeroLayout
      // As the page passes it: Maison's name and titles take the font through titleFontKey.
      pageStyle={withTitleFont(style, picked)}
      name="Amara Beauty Studio" kicker="LASHES · BROWS" location="Hackney, London"
      heroText="#111111" heroSub="#555555" heroIsDark={false}
      renderLogo={() => <View testID="logo" />}
      renderName={() => <Text testID="brand-name">Amara Beauty Studio</Text>}
      meta={null} details={null} about={null}
      accent="#8E5664" heroColour="#F5EEE9" cardColour="#FFFFFF"
      photoUris={['https://example.com/a.jpg', 'https://example.com/b.jpg', 'https://example.com/c.jpg']}
      pickedNameFont={picked}
    />,
  );
  // Tops that size the name to their measured width draw it once laid out.
  for (const node of view.UNSAFE_root.findAll(n => typeof n.props?.['onLayout'] === 'function')) {
    fireEvent(node, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 640 } } });
  }
  const faces = new Set<string>();
  for (const node of view.UNSAFE_root.findAllByType(Text)) {
    const flat = [node.props['style']].flat(Infinity).filter(Boolean) as { fontFamily?: string }[];
    for (const part of flat) if (typeof part.fontFamily === 'string') faces.add(part.fontFamily);
  }
  for (const node of view.UNSAFE_root.findAllByType(SvgText)) {
    if (typeof node.props['fontFamily'] === 'string') faces.add(node.props['fontFamily']);
  }
  view.unmount();
  return faces;
}

describe('the Business Name Font', () => {
  it('is the picked font, or nothing on Classic, whatever the style', () => {
    expect(pickedNameFont(PICKED)).toBe(PICKED);
    expect(pickedNameFont('default')).toBeNull();
    expect(pickedNameFont(null)).toBeNull();
  });

  const ownLettering = PAGE_STYLES.filter(style => !heroLettersInBrandFont(style) && !style.heroNameFont);

  it.each(ownLettering.map(style => [style.name, style] as const))('%s draws the name in the picked font', (_name, style) => {
    expect(facesIn(style, PICKED).has(PICKED_FACE)).toBe(true);
  });

  it.each(ownLettering.map(style => [style.name, style] as const))('%s keeps its own lettering on Classic', (_name, style) => {
    expect(facesIn(style, null).has(PICKED_FACE)).toBe(false);
  });
});
