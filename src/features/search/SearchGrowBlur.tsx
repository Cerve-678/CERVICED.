// A soft blur that comes over Home while its search icon grows into Search's
// bar (owner, 2026-12-30: "let me get a soft blur"). Search then fades in on
// top of the blurred Home. Drawn inside Home, under the growing bar (which
// sits above every screen), and only while a grow is running: it keeps its
// own state, so it never redraws Home, and it's gone again by the time
// anyone comes back from Search.

import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import ReAnimated, { interpolate, useAnimatedProps } from 'react-native-reanimated';
import { searchGrowProgress } from './searchBarCover';
import { onSearchGrowChange } from './SearchGrowOverlay';

// Soft, not frosted: Home stays recognisable behind the bar (owner,
// 2026-12-30: 22 was a bit much).
const SOFT_BLUR = 14;
// Reaches full softness while the icon is still dropping.
const BLUR_FULL_AT = 0.5;

const AnimatedBlur = ReAnimated.createAnimatedComponent(BlurView);

export function SearchGrowBlur({ isDark }: { isDark: boolean }) {
  const [growing, setGrowing] = useState(false);
  useEffect(() => onSearchGrowChange(setGrowing), []);
  if (!growing) return null;
  return <Blur isDark={isDark} />;
}

function Blur({ isDark }: { isDark: boolean }) {
  const animatedProps = useAnimatedProps(() => ({
    intensity: interpolate(searchGrowProgress.value, [0, BLUR_FULL_AT], [0, SOFT_BLUR], 'clamp'),
  }));
  return (
    <AnimatedBlur
      pointerEvents="none"
      // Starts at nothing: without it, the first frame draws expo-blur's
      // default strength (50) before the animated value takes over, which
      // read as a pop the moment the icon was tapped.
      intensity={0}
      tint={isDark ? 'dark' : 'light'}
      style={StyleSheet.absoluteFill}
      animatedProps={animatedProps}
    />
  );
}
