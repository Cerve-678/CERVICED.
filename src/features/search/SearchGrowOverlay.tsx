// Home's search icon grows into Search's search bar.
//
// Tapping the round icon stretches it, in place on Home, into a bar the
// exact size and spot of Search's own bar while the rest of Home fades
// behind it. Search then opens with a short cross-fade (HomeNavigator), and
// because its bar is already sitting where the grown one ended, the swap
// can't be seen: it reads as one bar the whole way. Coming back, the bar
// shrinks into the icon again. With Reduce Motion on, Search just opens.

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ReAnimated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SearchIcon } from '../../components/IconLibrary';
import TabIcon from '../../components/TabIcon';
import { searchBarTarget, type ScreenRect } from './searchBarRect';

// Search opens as the grow lands; its own fade (HomeNavigator) is shorter
// still, so the whole thing is over in about half a second.
export const SEARCH_GROW_MS = 300;
const SEARCH_SHRINK_MS = 260;
// Quick start, soft landing: the bar stretches out and settles.
const GROW_EASING = Easing.bezier(0.2, 0.9, 0.3, 1);

// The colours the grown bar has to match on both ends: Home's icon circle
// and Search's bar.
export interface SearchGrowColours {
  bg: string;
  iconBg: string;
  card: string;
  sub: string;
}

interface GrowRects {
  from: ScreenRect;
  to: ScreenRect;
}

export function useSearchGrow(onGrown: () => void) {
  const progress = useSharedValue(0);
  const [rects, setRects] = useState<GrowRects | null>(null);
  const reduceMotion = useReducedMotion();
  const layerRef = useRef<ViewInstance>(null);
  const grownRef = useRef(false);
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const grow = useCallback((iconRef: React.RefObject<ViewInstance | null>) => {
    const icon = iconRef.current;
    const layer = layerRef.current;
    if (grownRef.current) return;
    if (reduceMotion || !icon || !layer) {
      onGrown();
      return;
    }
    grownRef.current = true;
    // Both measured in window terms, then made relative to this layer, which
    // fills Home.
    layer.measureInWindow((layerX, layerY) => {
      icon.measureInWindow((x, y, width, height) => {
        if (!width || !height) {
          grownRef.current = false;
          onGrown();
          return;
        }
        const target = searchBarTarget(windowWidth, insets.top, Platform.OS);
        setRects({
          from: { x: x - layerX, y: y - layerY, width, height },
          to: { x: target.x - layerX, y: target.y - layerY, width: target.width, height: target.height },
        });
        progress.value = 0;
        progress.value = withTiming(1, { duration: SEARCH_GROW_MS, easing: GROW_EASING });
        setTimeout(onGrown, SEARCH_GROW_MS);
      });
    });
  }, [reduceMotion, onGrown, windowWidth, insets.top, progress]);

  // Called when Home is shown again: if the icon grew to get to Search, it
  // shrinks back now. A no-op any other time Home comes into view.
  const shrinkBack = useCallback(() => {
    if (!grownRef.current) return;
    grownRef.current = false;
    progress.value = withTiming(0, { duration: SEARCH_SHRINK_MS, easing: GROW_EASING });
    setTimeout(() => setRects(null), SEARCH_SHRINK_MS);
  }, [progress]);

  return useMemo(
    () => ({ grow, shrinkBack, layerRef, rects, progress }),
    [grow, shrinkBack, rects, progress],
  );
}

interface OverlayProps {
  layerRef: React.RefObject<ViewInstance | null>;
  rects: GrowRects | null;
  progress: SharedValue<number>;
  colours: SearchGrowColours;
  placeholder: string;
}

// Always mounted (so the layer can be measured), drawing nothing until a
// grow starts. Never takes a touch.
export function SearchGrowOverlay({ layerRef, rects, progress, colours, placeholder }: OverlayProps) {
  return (
    <View ref={layerRef} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {rects && <GrowingBar rects={rects} progress={progress} colours={colours} placeholder={placeholder} />}
    </View>
  );
}

function GrowingBar({ rects, progress, colours, placeholder }: {
  rects: GrowRects;
  progress: SharedValue<number>;
  colours: SearchGrowColours;
  placeholder: string;
}) {
  const { from, to } = rects;

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.7], [0, 1], 'clamp'),
  }));

  const barStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      left: from.x + (to.x - from.x) * p,
      top: from.y + (to.y - from.y) * p,
      width: from.width + (to.width - from.width) * p,
      height: from.height + (to.height - from.height) * p,
      borderRadius: interpolate(p, [0, 1], [from.height / 2, 18]),
      backgroundColor: interpolateColor(p, [0, 1], [colours.iconBg, colours.card]),
    };
  });

  // The icon from Home's circle hands over to the one Search's bar draws.
  const homeIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.35], [1, 0], 'clamp'),
  }));
  const barIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.25, 0.65], [0, 1], 'clamp'),
  }));
  const placeholderStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.55, 1], [0, 1], 'clamp'),
  }));

  return (
    <>
      <ReAnimated.View style={[StyleSheet.absoluteFill, { backgroundColor: colours.bg }, backdropStyle]} />
      <ReAnimated.View style={[styles.bar, barStyle]}>
        <ReAnimated.View style={[styles.slot, { left: (from.width - 18) / 2 }, homeIconStyle]}>
          <SearchIcon size={18} color={colours.sub} />
        </ReAnimated.View>
        <ReAnimated.View style={[styles.slot, styles.barIcon, barIconStyle]}>
          <TabIcon name="magnifying-glass" size={16} color={colours.sub} />
        </ReAnimated.View>
        <ReAnimated.View style={[styles.slot, styles.placeholder, { width: to.width - 54 }, placeholderStyle]}>
          <Text numberOfLines={1} style={[styles.placeholderText, { color: colours.sub }]}>{placeholder}</Text>
        </ReAnimated.View>
      </ReAnimated.View>
    </>
  );
}

// Positions inside the bar match SearchScreen's searchBar: 14pt padding,
// a 16pt icon, then a 10pt gap before the text.
const styles = StyleSheet.create({
  bar: { position: 'absolute', overflow: 'hidden' },
  slot: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  barIcon: { left: 14 },
  placeholder: { left: 40 },
  placeholderText: { fontSize: 15, fontFamily: 'Jura-VariableFont_wght' },
});
