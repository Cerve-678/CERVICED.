import React from 'react';
import { render } from '@testing-library/react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';
import { customPageStyle, DEFAULT_CUSTOM_CHOICES, type CustomChoices } from '../constants/customPageStyle';
import { PAGE_STYLES, type PageStyle } from '../constants/pageStyles';
import { PageSection, headingSitsInBoxLine, type PageStylePalette } from '../features/providers/ProfilePageStyle';

const palette = (pageStyle: PageStyle): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background: '#F5EEE9', cardBackground: '#F5EEE9', accent: '#8E5664',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle,
});

const custom = (picks: Partial<CustomChoices>) => customPageStyle({ ...DEFAULT_CUSTOM_CHOICES, ...picks });

/** The box a section is drawn in, and the view holding its title. */
function drawn(pageStyle: PageStyle) {
  const root = render(
    <PageSection section="about" palette={palette(pageStyle)}>
      <Text>Soft, natural lash sets</Text>
    </PageSection>,
  );
  const body = root.getByText('Soft, natural lash sets');
  const box = body.parent!.parent!;
  const titleHolder = box.children[0] as ReactTestInstance;
  return {
    box: StyleSheet.flatten(box.props['style'] as never) as Record<string, unknown>,
    titleHolder: StyleSheet.flatten(titleHolder.props['style'] as never) as Record<string, unknown> | undefined,
  };
}

describe('titles on outlined and tabbed boxes', () => {
  it('keeps every page style that has these boxes on a title made to sit in the line', () => {
    const boxed = PAGE_STYLES.filter(s => s.cards === 'outline' || s.cards === 'velvetTab');
    expect(boxed.length).toBeGreaterThan(0);
    for (const style of boxed) expect([style.key, headingSitsInBoxLine(style)]).toEqual([style.key, true]);
  });

  it('puts a page style\'s own title picked in Custom inside the box, not through its line', () => {
    for (const headingStyle of ['statement', 'signpost', 'crossover', 'flourish', 'coverStory', 'letterhead', 'heavyCaps'] as const) {
      for (const surface of ['outlined', 'tabbed'] as const) {
        const style = custom({ headingStyle, surface });
        expect([headingStyle, headingSitsInBoxLine(style)]).toEqual([headingStyle, false]);
        const { box, titleHolder } = drawn(style);
        expect(box['paddingTop']).toBe(20);
        expect(titleHolder?.['position']).toBeUndefined();
        expect(titleHolder?.['marginTop']).toBeUndefined();
      }
    }
  });

  it('keeps Custom\'s own titles in the line, taking their own height so a tall one pushes the text down', () => {
    for (const headingStyle of ['typed', 'script', 'underlined', 'silver'] as const) {
      for (const surface of ['outlined', 'tabbed'] as const) {
        const style = custom({ headingStyle, surface });
        expect(headingSitsInBoxLine(style)).toBe(true);
        const { box, titleHolder } = drawn(style);
        expect(box['paddingTop']).toBe(0);
        // In the flow of the box (not pinned over it), lifted onto the line.
        expect(titleHolder?.['position']).toBeUndefined();
        expect(titleHolder?.['marginTop']).toBeLessThan(0);
        expect(titleHolder?.['minHeight']).toBeGreaterThan(0);
      }
    }
  });
});
