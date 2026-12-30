// A round button that pops when tapped: it squeezes in the moment a finger
// touches it, then bounces back a touch bigger and settles as the finger
// lifts, and what it opens starts on that same release, with the bounce
// playing underneath (owner, 2026-12-30: Home's search and notification
// buttons should "pop or bounce" rather than drop; the tap still didn't
// "feel quick enough" while opening waited for the top of the bounce). The
// light haptic fires on release. With Reduce Motion it just opens.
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

// Squeeze under the finger, then overshoot and settle once it lifts.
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

  const done = useCallback(() => {
    busyRef.current = false;
  }, []);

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
    if (!reduceMotion) {
      // A second tap during the bounce is ignored, so it can't open twice.
      busyRef.current = true;
      // Bounces from wherever the squeeze has got to, even on a tap quicker
      // than the squeeze.
      scale.value = withSequence(
        withTiming(OVERSHOOT, { duration: OVERSHOOT_MS, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: SETTLE_MS, easing: Easing.inOut(Easing.quad) }, () => {
          runOnJS(done)();
        }),
      );
    }
    // Opens on the release itself; nothing waits on the bounce.
    onPress();
  }, [done, onPress, reduceMotion, scale]);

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
