// A round button that pops when tapped: it squeezes in, bounces back a touch
// bigger, then settles, and what it opens starts at the top of the bounce
// (owner, 2026-12-30: Home's search and notification buttons should "pop or
// bounce" rather than drop). The light haptic fires on the tap itself, so the
// press still feels instant. With Reduce Motion on it just opens.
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

// Squeeze, overshoot, settle: about a fifth of a second in all.
const SQUEEZE = 0.86;
const OVERSHOOT = 1.07;
const SQUEEZE_MS = 70;
const OVERSHOOT_MS = 90;
const SETTLE_MS = 70;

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

  const handlePress = useCallback(() => {
    if (busyRef.current) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (reduceMotion) {
      onPress();
      return;
    }
    busyRef.current = true;
    // What it opens starts at the top of the bounce; the settle back to full
    // size plays underneath, so nothing waits on it.
    scale.value = withSequence(
      withTiming(SQUEEZE, { duration: SQUEEZE_MS, easing: Easing.out(Easing.quad) }),
      withTiming(OVERSHOOT, { duration: OVERSHOOT_MS, easing: Easing.out(Easing.quad) }, () => {
        runOnJS(finish)();
      }),
      withTiming(1, { duration: SETTLE_MS, easing: Easing.inOut(Easing.quad) }),
    );
  }, [finish, onPress, reduceMotion, scale]);

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable ref={ref} onPress={handlePress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      <ReAnimated.View style={[style, popStyle]}>{children}</ReAnimated.View>
    </Pressable>
  );
});
