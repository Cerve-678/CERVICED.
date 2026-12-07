// CategoryTabPill.tsx
// Shared category-tab pill — frosted glass blur, a gradient sheen on the
// selected tab, and a spring scale-in on selection/press. This is the
// provider profile's original service-category tab treatment
// (was a local component there), now shared so Offers and Search use the
// exact same look instead of their own flatter, differently-animated tabs.
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ViewProps } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

export interface CategoryTabPillProps {
  category: string;
  isSelected: boolean;
  onPress: () => void;
  cardBg: string;
  blurIntensity: number;
  blurTint: 'light' | 'dark';
  borderColor: string;
  textColor: string;
  /** Square corners instead of the rounded pill (Branding → Card Shape). */
  square?: boolean;
}

const CategoryTabPill: React.FC<CategoryTabPillProps> = React.memo(
  ({ category, isSelected, onPress, cardBg, blurIntensity, blurTint, borderColor, textColor, square = false }) => {
    const pressAnimatedValue = useRef(new Animated.Value(1)).current;

    const handlePressIn = useCallback(() => {
      Animated.spring(pressAnimatedValue, {
        toValue: 0.95,
        useNativeDriver: true,
        tension: 300,
        friction: 10,
      }).start();
    }, [pressAnimatedValue]);

    const handlePressOut = useCallback(() => {
      Animated.spring(pressAnimatedValue, {
        toValue: 1,
        useNativeDriver: true,
        tension: 300,
        friction: 10,
      }).start();
    }, [pressAnimatedValue]);

    // The tab changes on onPress, never onPressOut. On the website
    // (react-native-web) a tap released inside its 50ms press delay fires
    // onPressIn/onPressOut only when the button also has an onPress, so a
    // quick tap or a click on a pill without one did nothing. onPress also
    // skips a press the rail's scroll cancelled, so swiping the tabs doesn't
    // pick one by accident.
    const handlePress = useCallback(() => {
      Haptics.selectionAsync().catch(() => {});
      onPress();
    }, [onPress]);

    const animatedStyle = useMemo(
      () => ({ transform: [{ scale: pressAnimatedValue }] }),
      [pressAnimatedValue],
    );

    // ── The website ───────────────────────────────────────────────────────
    // On an iPhone, Safari cancels react-native-web's own touch tracking the
    // moment a finger moves even slightly in this sideways-scrolling row, so
    // taps were lost and had to be repeated. The browser's own click fires
    // for every real tap and never for a swipe, so the website switches tab
    // on that, and dims the pill under the finger straight away.
    const [pressing, setPressing] = useState(false);
    // react-native-web passes these to the page; React Native's types don't
    // list them.
    const webPress = useMemo(() => ({
      onClick: () => {
        setPressing(false);
        handlePress();
      },
      onPointerDown: () => setPressing(true),
      onPointerUp: () => setPressing(false),
      onPointerCancel: () => setPressing(false),
      onPointerLeave: () => setPressing(false),
    }) as unknown as ViewProps, [handlePress]);

    const pill = (
          <View style={[styles.tab, { borderColor }, square && styles.tabSquare]}>
            <BlurView intensity={blurIntensity} tint={blurTint} style={[styles.tabBlur, { backgroundColor: cardBg }]}>
              {isSelected && (
                <LinearGradient
                  colors={
                    (blurTint === 'dark'
                      ? ['rgba(255,255,255,0.08)', 'transparent']
                      : ['rgba(255,255,255,0.3)', 'transparent']) as [string, string]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.gradientOverlay}
                />
              )}
              <Text style={[styles.tabText, isSelected && styles.tabTextSelected, { color: textColor }]}>
                {category}
              </Text>
            </BlurView>
          </View>
    );

    if (Platform.OS === 'web') {
      return (
        <View
          {...webPress}
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          style={[styles.webTarget, pressing && styles.webPressing]}
        >
          {pill}
        </View>
      );
    }

    return (
      <TouchableOpacity onPressIn={handlePressIn} onPressOut={handlePressOut} onPress={handlePress} activeOpacity={1}>
        <Animated.View style={animatedStyle}>
          {pill}
        </Animated.View>
      </TouchableOpacity>
    );
  },
);
CategoryTabPill.displayName = 'CategoryTabPill';

export default CategoryTabPill;

const styles = StyleSheet.create({
  // The website's tap target: a pointer, no grey tap flash on iPhone, and no
  // double-tap zoom wait.
  webTarget: {
    cursor: 'pointer',
    // @ts-expect-error web-only CSS properties react-native-web passes through
    WebkitTapHighlightColor: 'transparent',
    touchAction: 'manipulation',
  },
  webPressing: { opacity: 0.6 },
  tab: {
    borderRadius: 22,
    overflow: 'hidden',
    minWidth: 80,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tabSquare: {
    borderRadius: 0,
  },
  tabBlur: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: 'center',
    position: 'relative',
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '600',
  },
  tabTextSelected: {
    fontWeight: 'bold',
  },
});
