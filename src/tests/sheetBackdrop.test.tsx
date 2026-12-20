// Tapping outside a sheet closes it, except while the keyboard is up: then the
// first tap only puts the keyboard away, so nobody loses the sheet mid-note.
import React from 'react';
import { Keyboard } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SheetBackdrop } from '../components/SheetBackdrop';

function tapOutside(props: { disabled?: boolean } = {}) {
  const onClose = jest.fn();
  const { getByLabelText } = render(<SheetBackdrop onClose={onClose} {...props} />);
  fireEvent.press(getByLabelText('Close'));
  return onClose;
}

describe('tapping outside a sheet', () => {
  afterEach(() => jest.restoreAllMocks());

  it('closes it', () => {
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
    expect(tapOutside()).toHaveBeenCalledTimes(1);
  });

  it('only puts the keyboard away when it is up', () => {
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true);
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    expect(tapOutside()).not.toHaveBeenCalled();
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('does nothing while something is being sent', () => {
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
    expect(tapOutside({ disabled: true })).not.toHaveBeenCalled();
  });
});
