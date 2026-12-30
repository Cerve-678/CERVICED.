// Pins the drop cap (Branding → Name, owner 2026-12-30, A2 on the name-font
// boards): the first letter twice as tall as the rest, on the same line, the
// line no wider than the top measured it, and nothing changed with any other
// pick.
import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';

import { NameText, DROP_CAP_SCALE, dropCapParts } from '../features/providers/heroes/NameText';
import { HeroNameCaseContext } from '../features/providers/heroes/heroNameCase';
import { nameTextUnits } from '../features/providers/heroes/pickedFace';

describe('dropCapParts', () => {
  it('makes the first letter twice the rest, and the line no wider than before', () => {
    const style = { fontFamily: 'Prata-Regular', fontSize: 40, lineHeight: 56 };
    const parts = dropCapParts('Nails by Jo', style);
    expect(parts).not.toBeNull();
    const { first, rest, lead, lineStyle, capStyle } = parts!;
    expect([lead, first, rest]).toEqual(['', 'N', 'ails by Jo']);
    expect(capStyle.fontSize).toBe(Math.round((lineStyle.fontSize as number) * DROP_CAP_SCALE));
    const whole = nameTextUnits('Prata-Regular', 'Nails by Jo')!;
    const cap = nameTextUnits('Prata-Regular', 'N')!;
    const before = 40 * whole;
    const after = (lineStyle.fontSize as number) * (whole - cap) + (capStyle.fontSize as number) * cap;
    expect(after).toBeLessThanOrEqual(before + 1);
    expect(after).toBeGreaterThan(before * 0.95);
  });

  it('gives the big letter a line tall enough for it, and the rest their own line at their size', () => {
    const parts = dropCapParts('Nails by Jo', { fontFamily: 'Prata-Regular', fontSize: 40, lineHeight: 56 })!;
    const rest = parts.lineStyle.fontSize as number;
    expect(parts.lineStyle.lineHeight).toBe(Math.ceil(rest * 1.4));
    expect(parts.capStyle.lineHeight as number).toBeGreaterThan(rest * 1.4 + (parts.capStyle.fontSize as number - rest) * 0.5);
    // A line with no height of its own is left to its font.
    expect(dropCapParts('Nails', { fontSize: 30 })!.lineStyle.lineHeight).toBeUndefined();
  });

  it('starts at the first letter or number, leaving a leading mark plain', () => {
    expect(dropCapParts('@glowbymia', { fontSize: 30 })).toMatchObject({ lead: '@', first: 'g', rest: 'lowbymia' });
    expect(dropCapParts('2 Sisters', { fontSize: 30 })).toMatchObject({ lead: '', first: '2' });
    expect(dropCapParts('★ ★', { fontSize: 30 })).toBeNull();
  });

  it('still works for a face that was never measured', () => {
    const parts = dropCapParts('Nails', { fontFamily: 'NotAFont', fontSize: 30 })!;
    expect(parts.lineStyle.fontSize as number).toBeLessThan(30);
    expect(parts.capStyle.fontSize as number).toBeGreaterThan(30);
  });
});

describe('NameText', () => {
  const draw = (pick: 'dropCap' | 'upper' | null, dropCap?: boolean) => render(
    <HeroNameCaseContext.Provider value={pick}>
      <NameText style={{ fontSize: 30 }} dropCap={dropCap ?? true}>Amara Beauty</NameText>
    </HeroNameCaseContext.Provider>,
  );

  it('is the plain Text with any other pick, or on a line that isn\'t the first', () => {
    for (const tree of [draw(null), draw('upper'), draw('dropCap', false)]) {
      expect(tree.UNSAFE_getAllByType(Text)).toHaveLength(1);
      expect(tree.getByText('Amara Beauty')).toBeTruthy();
    }
  });

  it('draws the first letter big inside the same line when the drop cap is picked', () => {
    const tree = draw('dropCap');
    expect(tree.UNSAFE_getAllByType(Text)).toHaveLength(2);
    expect(tree.getByText('Amara Beauty')).toBeTruthy();
    expect(tree.getByText('A')).toBeTruthy();
  });

  it('takes the pick straight from the page on a plain top with no provider', () => {
    const tree = render(<NameText style={{ fontSize: 30 }} nameCase="dropCap">Amara</NameText>);
    expect(tree.getByText('A')).toBeTruthy();
  });
});
