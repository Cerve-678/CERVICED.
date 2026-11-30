import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { AnimatedEllipsis } from '../components/AnimatedEllipsis';

/** How many of the three dots are drawn (not transparent). */
function litDots(root: ReturnType<typeof render>): number {
  const dots = root.UNSAFE_getAllByType(Text).filter((n) => n.props['children'] === '.');
  expect(dots).toHaveLength(3);
  return dots.filter((n) => (n.props['style'] as { color?: string } | undefined)?.color !== 'transparent').length;
}

describe('AnimatedEllipsis', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('steps one, two, three dots and starts again', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const root = render(<Text>Building<AnimatedEllipsis /></Text>);
    await act(async () => {});
    expect(litDots(root)).toBe(3);
    act(() => { jest.advanceTimersByTime(450); });
    expect(litDots(root)).toBe(1);
    act(() => { jest.advanceTimersByTime(450); });
    expect(litDots(root)).toBe(2);
    act(() => { jest.advanceTimersByTime(450); });
    expect(litDots(root)).toBe(3);
  });

  it('holds a still "…" with Reduce Motion on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const root = render(<Text>Building<AnimatedEllipsis /></Text>);
    await act(async () => {});
    act(() => { jest.advanceTimersByTime(2000); });
    expect(litDots(root)).toBe(3);
  });
});
