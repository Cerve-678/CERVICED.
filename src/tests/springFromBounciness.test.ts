import { springFromBounciness } from '../utils/springFromBounciness';

// React Native's own conversion. It's an internal file without type
// declarations, so it's loaded through Jest with its shape spelled out.
const { fromBouncinessAndSpeed } = jest.requireActual<{
  fromBouncinessAndSpeed: (bounciness: number, speed: number) => { stiffness: number; damping: number };
}>('react-native/Libraries/Animated/SpringConfig');

describe('springFromBounciness', () => {
  // SlidingTabs' defaults, the softer and bouncier ends, and React Native's
  // own Animated.spring default (bounciness 8, speed 12).
  const cases: [number, number][] = [[6, 18], [8, 12], [0, 20], [12, 6], [20, 40]];

  it.each(cases)('matches React Native for bounciness %d, speed %d', (bounciness, speed) => {
    const ours = springFromBounciness(bounciness, speed);
    const reactNative = fromBouncinessAndSpeed(bounciness, speed);
    expect(ours.stiffness).toBeCloseTo(reactNative.stiffness, 9);
    expect(ours.damping).toBeCloseTo(reactNative.damping, 9);
    expect(ours.mass).toBe(1);
  });
});
