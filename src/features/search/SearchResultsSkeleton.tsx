// Quiet placeholder tiles in the shape of Search's results grid, shown while
// the very first results load (owner, 2026-12-30: "Checking providers" was
// showing while Home's search icon grew into the bar). They only fade in if
// loading is still going after a moment, so a quick load never flashes them.

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import ReAnimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const SHOW_AFTER_MS = 250;
const TILE_ROWS = 3;

export function SearchResultsSkeleton({ columns, colour, label }: { columns: number; colour: string; label: string }) {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.value = withDelay(SHOW_AFTER_MS, withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [opacity]);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const width = columns === 3 ? '32%' : '48%';
  return (
    <ReAnimated.View style={[styles.grid, fadeStyle]} accessible accessibilityLabel={label} accessibilityLiveRegion="polite">
      {Array.from({ length: columns * TILE_ROWS }, (_, index) => (
        <View key={index} style={[styles.tile, { width, backgroundColor: colour }]}>
          <View style={styles.photo} />
        </View>
      ))}
    </ReAnimated.View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingTop: 10 },
  tile: { borderRadius: 13, marginBottom: 10, overflow: 'hidden' },
  // The photo part of a card, plus room for its name and place underneath.
  photo: { aspectRatio: 1.25, marginBottom: 58 },
});
