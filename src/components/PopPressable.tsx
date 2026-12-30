// A round button that pops when tapped: it squeezes in the moment a finger
// touches it, bounces back a touch bigger on release, then settles, and what
// it opens starts at the top of the bounce (owner, 2026-12-30: Home's search
// and notification buttons should "pop or bounce" rather than drop, and the
// bounce wasn't "reacting quick enough to the tap" while it waited for the
// finger to lift before moving at all). The light haptic fires on release.
// With Reduce Motion on it just opens.
//
// The ref lands on an outer view that never scales, so anything measuring
// the button (the coach-mark tour, Search's grow from the icon) gets its
// resting size and spot, never a mid-bounce one.

import React, { forwardRef, useCallback, useRef } from 'react';
import { Platform, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import type { ViewInstance } from 'react-native';
import * as Haptics from 'expo-haptics';
import ReAnimated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

// Squeeze under the finger, then overshoot and settle once it lifts. Opens
// 80 ms after release.
const SQUEEZE = 0.86;
const OVERSHOOT = 1.07;
const SQUEEZE_MS = 60;
const OVERSHOOT_MS = 80;
const SETTLE_MS = 80;

interface Props {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  accessibilityLabel?: string;
}

export const PopPressable = forwardRef<ViewInstance, Props>(function PopPressable(
  { onPress, style, children, accessibilityLabel },
  ref,
) {
  const scale = useSharedValue(1);
  const busyRef = useRef(false);
  const reduceMotion = useReducedMotion();

  const finish = useCallback(() => {
    busyRef.current = false;
    onPress();
  }, [onPress]);

  // Squeezes as soon as the finger lands, so the button answers the touch
  // itself rather than the release.
  const handlePressIn = useCallback(() => {
    if (busyRef.current || reduceMotion) return;
    scale.value = withTiming(SQUEEZE, { duration: SQUEEZE_MS, easing: Easing.out(Easing.quad) });
  }, [reduceMotion, scale]);

  // A finger that slides off without tapping lets go of the squeeze. A real
  // tap's onPress comes straight after and takes over with the bounce.
  const handlePressOut = useCallback(() => {
    if (busyRef.current || reduceMotion) return;
    scale.value = withTiming(1, { duration: SETTLE_MS, easing: Easing.out(Easing.quad) });
  }, [reduceMotion, scale]);

  const handlePress = useCallback(() => {
    if (busyRef.current) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (reduceMotion) {
      onPress();
      return;
    }
    busyRef.current = true;
    // What it opens starts at the top of the bounce; the settle back to full
    // size plays underneath, so nothing waits on it. Bounces from wherever
    // the squeeze has got to, even on a tap quicker than the squeeze.
    scale.value = withSequence(
      withTiming(OVERSHOOT, { duration: OVERSHOOT_MS, easing: Easing.out(Easing.quad) }, () => {
        runOnJS(finish)();
      }),
      withTiming(1, { duration: SETTLE_MS, easing: Easing.inOut(Easing.quad) }),
    );
  }, [finish, onPress, reduceMotion, scale]);

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      ref={ref}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <ReAnimated.View style={[style, popStyle]}>{children}</ReAnimated.View>
    </Pressable>
  );
});
