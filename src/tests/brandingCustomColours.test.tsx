import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { getPageStyle } from '../constants/pageStyles';
import ProviderThemePicker, { type ThemeSelection } from '../features/providers/ProviderThemePicker';

jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}) }));

const custom: ThemeSelection = {
  themeChoice: 'custom',
  customBackdrop: '#E3C7CF',
  customCard: '#F9E9EE',
  customAccent: '#D98BA6',
  sheetColor: '#F5F1EC',
};
// The app root has a GestureHandlerRootView; the colour square needs one here too.
const renderPicker = (ui: React.ReactElement) => render(<GestureHandlerRootView>{ui}</GestureHandlerRootView>);

const colours = { textColor: '#000', subColor: '#777', borderColor: '#ccc', sepColor: '#eee', pageStyle: getPageStyle('classic') };

describe('Branding → Custom colours', () => {
  it('sets whichever of the three colours is being edited from a photo swatch', () => {
    const onChange = jest.fn();
    renderPicker(<ProviderThemePicker value={custom} onChange={onChange} {...colours} photoColours={['#123456', '#ABCDEF']} />);

    // Accent is edited first.
    fireEvent.press(screen.getByLabelText('Use #123456 from your photos'));
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, customAccent: '#123456' });

    fireEvent.press(screen.getByLabelText('Edit Card colour'));
    fireEvent.press(screen.getByLabelText('Use #ABCDEF from your photos'));
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, customCard: '#ABCDEF' });

    fireEvent.press(screen.getByLabelText('Edit Backdrop colour'));
    fireEvent.press(screen.getByLabelText('Use #123456 from your photos'));
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, customBackdrop: '#123456' });
  });

  it('takes a typed hex code once it is a whole colour', () => {
    const onChange = jest.fn();
    renderPicker(<ProviderThemePicker value={custom} onChange={onChange} {...colours} />);

    const hex = screen.getByLabelText('Hex colour code');
    fireEvent.changeText(hex, '#1D4');
    fireEvent.changeText(hex, '#1D4A');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, customAccent: '#11DD44' });
    fireEvent.changeText(hex, '1d4a3c');
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, customAccent: '#1D4A3C' });
  });

  it('hides the photo row when there are no photo colours and no way to choose one', () => {
    renderPicker(<ProviderThemePicker value={custom} onChange={jest.fn()} {...colours} />);
    expect(screen.queryByText('FROM YOUR PHOTOS')).toBeNull();
  });
});

describe('Branding → Custom colours follow the page style', () => {
  const tabs = () => ['Accent', 'Card', 'Backdrop', 'Content area'].filter(part => screen.queryByLabelText(`Edit ${part} colour`));

  it('makes the content area any colour on a style that has one', () => {
    const onChange = jest.fn();
    renderPicker(<ProviderThemePicker value={custom} onChange={onChange} {...colours} photoColours={['#123456']} />);
    expect(tabs()).toEqual(['Accent', 'Card', 'Backdrop', 'Content area']);
    fireEvent.press(screen.getByLabelText('Edit Content area colour'));
    fireEvent.press(screen.getByLabelText('Use #123456 from your photos'));
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, sheetColor: '#123456' });
  });

  it('drops the content area on a page without one, and keeps it in step with the page colour', () => {
    const onChange = jest.fn();
    renderPicker(<ProviderThemePicker value={custom} onChange={onChange} {...colours} pageStyle={getPageStyle('typeset')} photoColours={['#123456']} />);
    expect(tabs()).toEqual(['Accent', 'Card', 'Backdrop']);
    expect(screen.queryByText('CONTENT AREA')).toBeNull();
    fireEvent.press(screen.getByLabelText('Edit Backdrop colour'));
    fireEvent.press(screen.getByLabelText('Use #123456 from your photos'));
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, customBackdrop: '#123456', sheetColor: '#123456' });
  });

  it('goes back to Accent when the style changes to one without the colour being edited', () => {
    const onChange = jest.fn();
    const picker = (key: 'classic' | 'typeset') => (
      <GestureHandlerRootView>
        <ProviderThemePicker value={custom} onChange={onChange} {...colours} pageStyle={getPageStyle(key)} photoColours={['#123456']} />
      </GestureHandlerRootView>
    );
    const view = render(picker('classic'));
    fireEvent.press(screen.getByLabelText('Edit Content area colour'));
    view.rerender(picker('typeset'));
    fireEvent.press(screen.getByLabelText('Use #123456 from your photos'));
    expect(onChange).toHaveBeenLastCalledWith({ ...custom, customAccent: '#123456' });
  });
});

describe('Branding → content area', () => {
  const ring = 'sheet-dark-selected-ring';

  it.each([['Black', '#000000'], ['Brown', '#2B1A11'], ['Wine', '#3B0D14']])(
    'outlines a picked %s area in white so the pick shows',
    (_name, sheetColor) => {
      renderPicker(<ProviderThemePicker value={{ ...custom, sheetColor }} onChange={jest.fn()} {...colours} />);
      expect(screen.getAllByTestId(ring)).toHaveLength(1);
    },
  );

  it('leaves pale areas with just the usual border', () => {
    renderPicker(<ProviderThemePicker value={{ ...custom, sheetColor: '#CFCFCE' }} onChange={jest.fn()} {...colours} />);
    expect(screen.queryByTestId(ring)).toBeNull();
    expect(screen.getByLabelText('Smoke').props['accessibilityState']).toEqual({ selected: true });
  });
});
