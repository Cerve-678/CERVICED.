// The owner, 2026-12-20: After Dark's "Signature Services" had "Services"
// sitting lower than the line. A phone lines two texts up by their letters but
// leaves a text's own paddingTop out of the sum (React Native's
// ParagraphShadowNode::baseline), so the room withScriptRoom puts above a
// script's loops pushed the script word down by that much. A browser counts it.
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';
import { PageSectionHeading } from '../features/providers/ProfilePageStyle';
import { withScriptRoom, withScriptRoomOnLine } from '../features/providers/heroes/scriptRoom';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import { samplePageProvider } from '../web/dev/samplePageProvider';

type StyleKey = Parameters<typeof samplePageProvider>[0];

const heading = (key: StyleKey): RenderResult =>
  render(<PageSectionHeading section="services" palette={buildProviderPagePalette(samplePageProvider(key)).sectionPalette} />);

const word = { fontFamily: 'MeaCulpa-Regular', fontSize: 42, lineHeight: 52 };
const flat = (style: Parameters<typeof StyleSheet.flatten>[0]) => StyleSheet.flatten(style) as Record<string, unknown>;

describe('a script word beside a plain one', () => {
  it.each([['afterDark', 'Services'], ['arch', 'The'], ['scrapbook', 'services']] as const)('sits on the same line on a phone in %s', (key, text) => {
    const style = flat(heading(key).getByText(text).props['style']);
    expect(style['paddingTop']).toBeGreaterThan(0);
    expect(style['transform']).toEqual([{ translateY: -(style['paddingTop'] as number) }]);
  });

  it('keeps the room round the loops and the height of the row', () => {
    const before = flat(withScriptRoom(word)) as Record<string, number>;
    const after = flat(withScriptRoomOnLine(word)) as Record<string, number>;
    for (const edge of ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'lineHeight'] as const) expect(after[edge]).toBe(before[edge]);
    expect(after['marginTop']! + after['marginBottom']!).toBe(before['marginTop']! + before['marginBottom']!);
  });

  it('leaves the website, which already counts the room, and plain fonts alone', () => {
    const plain = { fontFamily: 'Jost-Regular', fontSize: 20 };
    expect(withScriptRoomOnLine(plain)).toBe(plain);
    const phone = Platform.OS;
    Platform.OS = 'web';
    try {
      expect(flat(withScriptRoomOnLine(word))).toEqual(flat(withScriptRoom(word)));
    } finally {
      Platform.OS = phone;
    }
  });
});
