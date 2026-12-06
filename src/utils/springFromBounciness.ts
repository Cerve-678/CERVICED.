// React Native's Animated.spring takes { bounciness, speed }; Reanimated's
// withSpring takes { stiffness, damping, mass }. This is React Native's own
// conversion (Libraries/Animated/SpringConfig.js, fromBouncinessAndSpeed), so
// an animation moved off the JS thread onto Reanimated keeps exactly the feel
// it had. Mass is 1, as in Animated.spring.
//
// src/tests/springFromBounciness.test.ts checks it against React Native's own
// function, so a change there shows up as a failing test, not a subtly
// different spring.

export interface PhysicsSpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

function normalize(value: number, startValue: number, endValue: number): number {
  return (value - startValue) / (endValue - startValue);
}

function projectNormal(n: number, start: number, end: number): number {
  return start + n * (end - start);
}

function quadraticOutInterpolation(t: number, start: number, end: number): number {
  const eased = 2 * t - t * t;
  return eased * end + (1 - eased) * start;
}

function frictionWithoutBounce(tension: number): number {
  if (tension <= 18) return 0.0007 * tension ** 3 - 0.031 * tension ** 2 + 0.64 * tension + 1.28;
  if (tension <= 44) return 0.000044 * tension ** 3 - 0.006 * tension ** 2 + 0.36 * tension + 2;
  return 0.00000045 * tension ** 3 - 0.000332 * tension ** 2 + 0.1078 * tension + 5.84;
}

export function springFromBounciness(bounciness: number, speed: number): PhysicsSpringConfig {
  const b = projectNormal(normalize(bounciness / 1.7, 0, 20), 0, 0.8);
  const s = normalize(speed / 1.7, 0, 20);
  const tension = projectNormal(s, 0.5, 200);
  const friction = quadraticOutInterpolation(b, frictionWithoutBounce(tension), 0.01);
  return {
    stiffness: (tension - 30) * 3.62 + 194,
    damping: (friction - 8) * 3 + 25,
    mass: 1,
  };
}
