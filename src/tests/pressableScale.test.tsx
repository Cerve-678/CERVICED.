import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { PressableScale } from '../components/PressableScale';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

describe('PressableScale', () => {
  beforeEach(() => jest.clearAllMocks());

  it('opens what it was tapped for, once', () => {
    const onPress = jest.fn();
    render(<PressableScale onPress={onPress} accessibilityLabel="Studio Noor"><Text>card</Text></PressableScale>);
    fireEvent.press(screen.getByLabelText('Studio Noor'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("doesn't open anything when the touch only presses in and out (a scroll that started on it)", () => {
    const onPress = jest.fn();
    render(<PressableScale onPress={onPress} accessibilityLabel="Studio Noor"><Text>card</Text></PressableScale>);
    const card = screen.getByLabelText('Studio Noor');
    fireEvent(card, 'pressIn');
    fireEvent(card, 'pressOut');
    expect(onPress).not.toHaveBeenCalled();
  });

  it('still hands pressIn and pressOut to the caller', () => {
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    render(
      <PressableScale onPress={() => {}} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityLabel="card">
        <Text>card</Text>
      </PressableScale>,
    );
    const card = screen.getByLabelText('card');
    fireEvent(card, 'pressIn');
    fireEvent(card, 'pressOut');
    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
  });

  it('gives no haptic of its own unless asked, so a handler that already buzzes is not doubled', () => {
    render(<PressableScale onPress={() => {}} accessibilityLabel="card"><Text>card</Text></PressableScale>);
    fireEvent.press(screen.getByLabelText('card'));
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it('gives the haptic it was asked for on the tap', () => {
    render(<PressableScale onPress={() => {}} haptic="light" accessibilityLabel="card"><Text>card</Text></PressableScale>);
    fireEvent.press(screen.getByLabelText('card'));
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  });

  it('reads as a button to screen readers by default', () => {
    render(<PressableScale onPress={() => {}} accessibilityLabel="card"><Text>card</Text></PressableScale>);
    expect(screen.getByRole('button', { name: 'card' })).toBeTruthy();
  });

  it('does nothing when disabled', () => {
    const onPress = jest.fn();
    render(<PressableScale onPress={onPress} disabled accessibilityLabel="card"><Text>card</Text></PressableScale>);
    fireEvent.press(screen.getByLabelText('card'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
