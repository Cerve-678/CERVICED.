import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import { LogoZoomViewer } from '../features/providers/LogoZoomViewer';

const logo = 'https://example.com/logo.png';

describe('LogoZoomViewer', () => {
  it('shows only the logo, and a tap anywhere shrinks it back and closes it', () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    const { getByLabelText, queryByText } = render(
      <LogoZoomViewer uri={logo} visible onClose={onClose} accessibilityName="Glow Studio" />,
    );
    // No page counter, caption or close button: just the logo.
    expect(queryByText(/Page|zoom/i)).toBeNull();
    fireEvent.press(getByLabelText('Glow Studio logo. Tap to close'));
    // Closes once the logo has shrunk back into its place on the page.
    expect(onClose).not.toHaveBeenCalled();
    act(() => { jest.runAllTimers(); });
    expect(onClose).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('closes only once when tapped twice while it shrinks back', () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    const { getByLabelText } = render(
      <LogoZoomViewer
        uri={logo}
        visible
        onClose={onClose}
        origin={{ x: 120, y: 90, width: 148, height: 148 }}
        accessibilityName="Glow Studio"
      />,
    );
    const backdrop = getByLabelText('Glow Studio logo. Tap to close');
    fireEvent.press(backdrop);
    fireEvent.press(backdrop);
    act(() => { jest.runAllTimers(); });
    expect(onClose).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('draws nothing for a provider without a logo', () => {
    const { toJSON } = render(
      <LogoZoomViewer uri={null} visible onClose={() => {}} accessibilityName="Glow Studio" />,
    );
    expect(toJSON()).toBeNull();
  });
});
