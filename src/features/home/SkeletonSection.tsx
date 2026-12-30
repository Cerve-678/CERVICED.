import React, { useEffect, useRef } from 'react';
import { Animated, View, type ViewStyle } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { MIX_SECTION_GAP, MIX_TITLE_GAP } from './mixStyles';

/** A slow pulse between 30% and 65% opacity, shared by every block it's given to. */
function useShimmer() {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(shimmer, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.timing(shimmer, { toValue: 0, duration: 900, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [shimmer]);
  return shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.65] });
}

interface SkeletonSectionProps {
  cardWidth: number;
  cardHeight: number;
  borderRadius?: number;
  count?: number;
}

/** Shimmering row placeholder for Home discovery content. */
export function SkeletonSection({ cardWidth, cardHeight, borderRadius = 16, count = 4 }: SkeletonSectionProps) {
  const { palette: P } = useTheme();
  const opacity = useShimmer();
  return (
    <View style={{ flexDirection: 'row', paddingLeft: 2 }}>
      {Array.from({ length: count }).map((_, index) => (
        <Animated.View key={index} style={{ width: cardWidth, height: cardHeight, borderRadius, backgroundColor: P.surface, opacity, marginRight: 16 }} />
      ))}
    </View>
  );
}

/**
 * What Home shows under Choose a service while it waits to show everything
 * at once (owner, 2026-12-30: "add loading skeleton"): the shapes of the
 * first sections, Your providers, the occasion panel and Popular treatments,
 * so the space isn't blank and the page jumps less when they land.
 */
export function HomeMixSkeleton({ topGap }: { topGap: number }) {
  const { palette: P } = useTheme();
  const opacity = useShimmer();
  const block = (style: ViewStyle, key?: number) => (
    <Animated.View key={key} style={[{ backgroundColor: P.surface, opacity }, style]} />
  );
  // A 22pt bar in the 28pt line a section title takes.
  const title = (width: number) => block({ width, height: 22, borderRadius: 8, marginTop: 3, marginBottom: MIX_TITLE_GAP + 3 });
  const row = (count: number, width: number, height: number, borderRadius: number) => (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {Array.from({ length: count }).map((_, index) => block({ width, height, borderRadius }, index))}
    </View>
  );
  return (
    <View style={{ overflow: 'hidden' }} pointerEvents="none">
      <View style={{ marginTop: topGap }}>
        {title(150)}
        {row(3, 160, 70, 12)}
      </View>
      <View style={{ marginTop: MIX_SECTION_GAP }}>
        {block({ height: 190, borderRadius: 16 })}
      </View>
      <View style={{ marginTop: MIX_SECTION_GAP }}>
        {title(200)}
        {row(4, 84, 32, 16)}
        <View style={{ height: 12 }} />
        {row(3, 150, 190, 14)}
      </View>
    </View>
  );
}
