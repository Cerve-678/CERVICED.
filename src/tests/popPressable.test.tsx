import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PopPressable } from '../components/PopPressable';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}));

describe('PopPressable', () => {
  it('opens what it was tapped for once the pop has played, once per tap', async () => {
    jest.useFakeTimers();
    const onPress = jest.fn();
    render(<PopPressable onPress={onPress} accessibilityLabel="Search"><Text>icon</Text></PopPressable>);
    fireEvent.press(screen.getByLabelText('Search'));
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(onPress).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it("doesn't open anything when the finger slides off without tapping", async () => {
    jest.useFakeTimers();
    const onPress = jest.fn();
    render(<PopPressable onPress={onPress} accessibilityLabel="Notifications"><Text>bell</Text></PopPressable>);
    const button = screen.getByLabelText('Notifications');
    fireEvent(button, 'pressIn');
    fireEvent(button, 'pressOut');
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(onPress).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});
