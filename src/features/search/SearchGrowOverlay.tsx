// Home's search icon grows into Search's search bar.
//
// Tapping the round icon stretches it, in place on Home, into a bar the
// exact size and spot of Search's own bar while the rest of Home fades
// behind it. Search then opens with a short cross-fade (HomeNavigator), and
// because its bar is already sitting where the grown one ended, the swap
// can't be seen: it reads as one bar the whole way. Coming back, the bar
// shrinks into the icon again. With Reduce Motion on, Search just opens.
//
// Two things keep it smooth, and both were missing at first (the bar used to
// appear half-grown, like it burst out of the icon):
// - The overlay keeps its own state behind a ref, so starting a grow redraws
//   this small layer, never the whole of Home.
// - The clock only starts once the bar is on screen (GrowingBar's effect),
//   and Search opens when the grow finishes, not on a timer.

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ReAnimated, {
  Easing,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SearchIcon } from '../../components/IconLibrary';
import { searchBarTarget, type ScreenRect } from './searchBarRect';

const SEARCH_GROW_MS = 280;
const SEARCH_SHRINK_MS = 230;
// An even ease in and out: the bar gathers, stretches, and settles, rather
// than shooting out of the icon.
const GROW_EASING = Easing.bezier(0.3, 0, 0.25, 1);

// Inside the bar, matching SearchScreen's searchBar: 14pt padding, a 16pt
// icon, then a 10pt gap before the text.
const HOME_ICON = 18;
const BAR_ICON = 16;
const BAR_ICON_LEFT = 14;
const BAR_TEXT_LEFT = 40;

// The colours the grown bar has to match on both ends: Home's icon circle
// and Search's bar.
export interface SearchGrowColours {
  bg: string;
  iconBg: string;
  card: string;
  sub: string;
}

export interface SearchGrowHandle {
  // Grows from the icon, then calls onGrown (which opens Search).
  grow: (iconRef: React.RefObject<ViewInstance | null>, onGrown: () => void) => void;
  // Called whenever Home is shown again: shrinks back if it had grown.
  shrinkBack: () => void;
}

interface GrowRects {
  from: ScreenRect;
  to: ScreenRect;
}

interface Run {
  rects: GrowRects;
  direction: 'grow' | 'shrink';
  onDone: () => void;
}

interface OverlayProps {
  progress: SharedValue<number>;
  colours: SearchGrowColours;
  placeholder: string;
}

export const SearchGrowOverlay = forwardRef<SearchGrowHandle, OverlayProps>(function SearchGrowOverlay(
  { progress, colours, placeholder },
  ref,
) {
  const [run, setRun] = useState<Run | null>(null);
  const layerRef = useRef<ViewInstance>(null);
  const busyRef = useRef(false);
  const grownRef = useRef<GrowRects | null>(null);
  const reduceMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  useImperativeHandle(ref, () => ({
    grow: (iconRef, onGrown) => {
      const icon = iconRef.current;
      const layer = layerRef.current;
      if (busyRef.current) return;
      if (reduceMotion || !icon || !layer) {
        onGrown();
        return;
      }
      busyRef.current = true;
      // Both measured in window terms, then made relative to this layer,
      // which fills Home.
      layer.measureInWindow((layerX, layerY) => {
        icon.measureInWindow((x, y, width, height) => {
          if (!width || !height) {
            busyRef.current = false;
            onGrown();
            return;
          }
          const target = searchBarTarget(windowWidth, insets.top, Platform.OS);
          const rects: GrowRects = {
            from: { x: x - layerX, y: y - layerY, width, height },
            to: { x: target.x - layerX, y: target.y - layerY, width: target.width, height: target.height },
          };
          grownRef.current = rects;
          setRun({
            rects,
            direction: 'grow',
            onDone: () => {
              busyRef.current = false;
              onGrown();
            },
          });
        });
      });
    },
    shrinkBack: () => {
      const rects = grownRef.current;
      if (!rects) return;
      grownRef.current = null;
      busyRef.current = true;
      setRun({
        rects,
        direction: 'shrink',
        onDone: () => {
          busyRef.current = false;
          setRun(null);
        },
      });
    },
  }), [reduceMotion, windowWidth, insets.top]);

  return (
    <View ref={layerRef} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {run && <GrowingBar progress={progress} run={run} colours={colours} placeholder={placeholder} />}
    </View>
  );
});

function GrowingBar({ run, progress, colours, placeholder }: OverlayProps & { run: Run }) {
  const { rects: { from, to }, direction, onDone } = run;

  // Runs after the bar is mounted, so the first frame drawn is the start of
  // the animation, not a point partway through it.
  useEffect(() => {
    const end = direction === 'grow' ? 1 : 0;
    progress.value = withTiming(
      end,
      { duration: direction === 'grow' ? SEARCH_GROW_MS : SEARCH_SHRINK_MS, easing: GROW_EASING },
      (finished) => {
        if (finished) runOnJS(onDone)();
      },
    );
  }, [direction, onDone, progress]);

  return <Bar progress={progress} from={from} to={to} colours={colours} placeholder={placeholder} />;
}

function Bar({ progress, from, to, colours, placeholder }: {
  progress: SharedValue<number>;
  from: ScreenRect;
  to: ScreenRect;
  colours: SearchGrowColours;
  placeholder: string;
}) {
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  // Two fixed-size rounded clips reveal the bar from opposite ends.
  // The outer clip follows the left edge. The inner one slides right until
  // both coincide. Counter-translate the contents to keep them undistorted.
  const hiddenWidth = to.width - from.width;
  const clipStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      borderRadius: interpolate(p, [0, 1], [to.height / 2, 18]),
      transform: [
        { translateX: from.x + (to.x - from.x) * p },
        { translateY: interpolate(p, [0, 1], [from.y + (from.height - to.height) / 2, to.y]) },
        { scaleY: interpolate(p, [0, 1], [from.height / to.height, 1]) },
      ],
    };
  });
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -hiddenWidth * (1 - progress.value) }],
    borderRadius: interpolate(progress.value, [0, 1], [to.height / 2, 18]),
    backgroundColor: interpolateColor(progress.value, [0, 1], [colours.iconBg, colours.card]),
  }));
  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: hiddenWidth * (1 - progress.value) },
      { scaleY: to.height / (from.height + (to.height - from.height) * progress.value) },
    ],
  }));

  // One icon the whole way: it slides from the middle of the circle to where
  // Search's bar draws its own, shrinking from 18pt to 16pt as it goes.
  const iconStartLeft = (from.width - HOME_ICON) / 2;
  const iconEndLeft = BAR_ICON_LEFT - (HOME_ICON - BAR_ICON) / 2;
  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [iconStartLeft, iconEndLeft]) },
      { scale: interpolate(progress.value, [0, 1], [1, BAR_ICON / HOME_ICON]) },
    ],
  }));

  const placeholderStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.6, 1], [0, 1], 'clamp'),
  }));

  return (
    <>
      <ReAnimated.View style={[StyleSheet.absoluteFill, { backgroundColor: colours.bg }, backdropStyle]} />
      <ReAnimated.View style={[styles.bar, { width: to.width, height: to.height }, clipStyle]}>
        <ReAnimated.View style={[StyleSheet.absoluteFill, styles.bar, fillStyle]}>
          <ReAnimated.View style={[StyleSheet.absoluteFill, contentStyle]}>
            <ReAnimated.View style={[styles.slot, iconStyle]}>
              <SearchIcon size={HOME_ICON} color={colours.sub} />
            </ReAnimated.View>
            <ReAnimated.View style={[styles.slot, { left: BAR_TEXT_LEFT, width: to.width - BAR_TEXT_LEFT - BAR_ICON_LEFT }, placeholderStyle]}>
              <Text numberOfLines={1} style={[styles.placeholderText, { color: colours.sub }]}>{placeholder}</Text>
            </ReAnimated.View>
          </ReAnimated.View>
        </ReAnimated.View>
      </ReAnimated.View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', overflow: 'hidden' },
  slot: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  placeholderText: { fontSize: 15, fontFamily: 'Jura-VariableFont_wght' },
});
