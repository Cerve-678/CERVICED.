// The add-on picker closes on a tap above it, like every other sheet, keeping
// what was picked: the same as ✕.
import React from 'react';
import { Keyboard } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddOnPickerModal } from '../features/bookings/AddOnPickerModal';
import { setLanguage } from '../i18n/languageStore';

describe('tapping above the add-on picker', () => {
  beforeEach(() => setLanguage('en'));
  afterEach(() => jest.restoreAllMocks());

  it('closes it with the picks so far', () => {
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
    const onDone = jest.fn();
    const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
    const { getByLabelText, getByText } = render(
      <SafeAreaProvider initialMetrics={metrics}>
      <AddOnPickerModal
        visible
        asOverlay
        serviceName="Gel Manicure"
        addOns={[{ id: 'a1', name: 'Nail art', price: 5 }]}
        initialSelected={[]}
        accentColor="#AF9197"
        tokens={{ text: '#000', sub: '#555', border: '#ddd', surface: '#fff', bg: '#fff' }}
        onDone={onDone}
      />
      </SafeAreaProvider>,
    );
    fireEvent.press(getByText('Nail art'));
    fireEvent.press(getByLabelText('Close'));
    expect(onDone).toHaveBeenCalledWith([{ id: 'a1', name: 'Nail art', price: 5, extraMinutes: 0 }]);
  });
});
