// The press for anything a client taps to open: a card, a tile, a row. It
// sinks a little under the finger and settles back with a soft spring when
// the finger lifts, which reads as touching something with weight rather
// than a screen dimming. The touch itself still arrives through React
// Native's JS press handling, but once it has, the sink and settle run on
// the UI thread, so they stay smooth however busy the screen behind is.
//
// It follows DESIGN_SYSTEM.md's tap rule: the squeeze is on onPressIn and
// onPressOut, and what it opens fires only on onPress, so a touch that turns
// into a scroll never opens anything. The squeeze waits a moment (pressDelay)
// so a card a scroll starts on doesn't flinch.
//
// Small icon buttons, links and chips keep TouchableOpacity and the
// activeOpacity table; this is for things big enough to feel pressed.
// With Reduce Motion on, it dims instead of moving.
//
// It owns `transform` (or `opacity` with Reduce Motion): one passed in
// `style` is replaced. Put a transform on a View inside it instead.

import React, { forwardRef, useCallback } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ViewInstance } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** How far a card sinks: enough to feel, not enough to look like it shrank. */
export const PRESS_SCALE = 0.97;
const SINK = { duration: 110, easing: Easing.out(Easing.quad) };
// A touch under critical damping, so it lands with the faintest settle.
const SETTLE = { damping: 18, stiffness: 260, mass: 0.6 };
const REDUCED_DIM = 0.7;
const DEFAULT_PRESS_DELAY_MS = 60;

type Haptic = 'light' | 'medium' | 'selection';

export interface PressableScaleProps
  extends Omit<PressableProps, 'style' | 'children' | 'unstable_pressDelay'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** How far it sinks. Wide cards read better a touch shallower (0.98). */
  scaleTo?: number;
  /** A haptic on the tap itself. Leave unset when onPress already gives one. */
  haptic?: Haptic;
  /** How long a touch waits before the squeeze shows, in ms. */
  pressDelay?: number;
}

function fireHaptic(kind: Haptic) {
  if (kind === 'selection') {
    Haptics.selectionAsync().catch(() => {});
    return;
  }
  const style = kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light;
  Haptics.impactAsync(style).catch(() => {});
}

export const PressableScale = forwardRef<ViewInstance, PressableScaleProps>(function PressableScale(
  {
    style,
    children,
    scaleTo = PRESS_SCALE,
    haptic,
    pressDelay = DEFAULT_PRESS_DELAY_MS,
    onPress,
    onPressIn,
    onPressOut,
    accessibilityRole = 'button',
    ...rest
  },
  ref,
) {
  const pressed = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  const handlePressIn = useCallback((e: GestureResponderEvent) => {
    pressed.set(withTiming(1, SINK));
    onPressIn?.(e);
  }, [onPressIn, pressed]);

  const handlePressOut = useCallback((e: GestureResponderEvent) => {
    pressed.set(reduceMotion ? withTiming(0, SINK) : withSpring(0, SETTLE));
    onPressOut?.(e);
  }, [onPressOut, pressed, reduceMotion]);

  const handlePress = useCallback((e: GestureResponderEvent) => {
    if (haptic) fireHaptic(haptic);
    onPress?.(e);
  }, [haptic, onPress]);

  const pressStyle = useAnimatedStyle(() => {
    const p = pressed.get();
    if (reduceMotion) return { opacity: 1 - (1 - REDUCED_DIM) * p };
    return { transform: [{ scale: 1 - (1 - scaleTo) * p }] };
  });

  return (
    <AnimatedPressable
      ref={ref}
      {...rest}
      accessibilityRole={accessibilityRole}
      unstable_pressDelay={pressDelay}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress ? handlePress : undefined}
      style={[style, pressStyle]}
    >
      {children}
    </AnimatedPressable>
  );
});
