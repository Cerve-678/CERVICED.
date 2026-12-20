import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ProviderThemePicker, { type ThemeSelection } from '../features/providers/ProviderThemePicker';
import { getPageStyle, PAGE_STYLES } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { parlourColours } from '../features/providers/heroes/ParlourHero';

jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}) }));

const parlour = getPageStyle('parlour');
const theirs: ThemeSelection = {
  themeChoice: 'app',
  customBackdrop: '#E3C7CF',
  customCard: '#F9E9EE',
  customAccent: '#D98BA6',
  sheetColor: '#F5F1EC',
};
const props = { textColor: '#000', subColor: '#777', borderColor: '#ccc', sepColor: '#eee' };

// Owner, 2026-12-20: 101010 + FFBE0B, 004643 + F0EDE5 and FE9DCD + 224F26 for Parlour.
describe('Parlour colour sets', () => {
  it('offers plum and blush, then the three the owner gave, the page first and their colour second', () => {
    expect(parlour.colourSets!.map(set => [set.name, set.colours.backdrop, set.colours.accent])).toEqual([
      ['Plum & Blush', '#3A2433', '#E8C6D2'],
      ['Black & Amber', '#101010', '#FFBE0B'],
      ['Teal & Cream', '#004643', '#F0EDE5'],
      ['Pink & Green', '#FE9DCD', '#224F26'],
    ]);
    expect(parlour.ownColours).toEqual(parlour.colourSets![0]!.colours);
    expect(PAGE_STYLES.filter(style => style.colourSets).map(style => style.key)).toEqual(['parlour']);
  });

  it('keeps one page colour on the bare page, and reads clearly in every set', () => {
    for (const { colours } of parlour.colourSets!) {
      expect(colours.sheet).toBe(colours.backdrop);
      const c = parlourColours(colours.accent, colours.sheet);
      expect(contrastRatio(c.ink, c.panel)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.accent, c.panel)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.title, c.panel)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c.onButton, c.button)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('shows a Parlour row that lays all four colours on, and marks the one picked', () => {
    const onChange = jest.fn();
    // Once a set is picked, Make your own's colour square opens below, which needs the app root's gesture view.
    const { rerender } = render(<GestureHandlerRootView><ProviderThemePicker value={theirs} onChange={onChange} pageStyle={parlour} {...props} /></GestureHandlerRootView>);
    expect(screen.getByText('PARLOUR')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Teal & Cream'));
    const picked = { ...theirs, themeChoice: 'custom', customBackdrop: '#004643', customCard: '#094D4A', customAccent: '#F0EDE5', sheetColor: '#004643' };
    expect(onChange).toHaveBeenCalledWith(picked);

    rerender(<GestureHandlerRootView><ProviderThemePicker value={picked} onChange={onChange} pageStyle={parlour} {...props} /></GestureHandlerRootView>);
    expect(screen.getByLabelText('Teal & Cream').props['accessibilityState']).toEqual({ selected: true });
    expect(screen.getByLabelText('Custom').props['accessibilityState']).toEqual({ selected: false });
  });

  it('is locked like Make your own for a link-only provider, and not shown on other styles', () => {
    const onChange = jest.fn();
    const onLockedPress = jest.fn();
    const { rerender } = render(
      <ProviderThemePicker value={theirs} onChange={onChange} pageStyle={parlour} {...props} unlockedThemes={['app']} onLockedPress={onLockedPress} />,
    );
    fireEvent.press(screen.getByLabelText('Black & Amber, locked'));
    expect(onChange).not.toHaveBeenCalled();
    expect(onLockedPress).toHaveBeenCalledTimes(1);

    rerender(<ProviderThemePicker value={theirs} onChange={onChange} pageStyle={getPageStyle('cocoa')} {...props} />);
    expect(screen.queryByLabelText('Black & Amber')).toBeNull();
  });
});
