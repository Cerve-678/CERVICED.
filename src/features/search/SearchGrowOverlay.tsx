// Home's search icon grows into Search's search bar.
//
// Tapping the round icon drops it straight down, in place on Home, then
// opens it out into a bar the exact size and spot of Search's own bar while
// the rest of Home fades behind it. Search then opens with a short
// cross-fade (HomeNavigator), and because its bar is already sitting where
// the grown one ended, the swap can't be seen: it reads as one bar the whole
// way. It plays on the way in only (owner, 2026-12-30): coming back, Home is
// simply there again, with the icon in its place. With Reduce Motion on,
// Search just opens.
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
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SearchIcon } from '../../components/IconLibrary';
import { searchBarTarget, type ScreenRect } from './searchBarRect';

const SEARCH_GROW_MS = 420;
// An even ease in and out: the bar gathers, stretches, and settles, rather
// than shooting out of the icon.
const GROW_EASING = Easing.bezier(0.45, 0, 0.2, 1);
// Of the whole run: the drop takes the first part, the opening the rest,
// overlapping a little so it never stops dead between the two.
const DROP_ENDS = 0.45;
const OPEN_STARTS = 0.35;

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
  // Called whenever Home is shown again: takes the grown bar away at once.
  clear: () => void;
}

interface GrowRects {
  from: ScreenRect;
  to: ScreenRect;
}

interface Run {
  rects: GrowRects;
  onDone: () => void;
}

interface OverlayProps {
  colours: SearchGrowColours;
  placeholder: string;
}

export const SearchGrowOverlay = forwardRef<SearchGrowHandle, OverlayProps>(function SearchGrowOverlay(
  { colours, placeholder },
  ref,
) {
  const [run, setRun] = useState<Run | null>(null);
  const layerRef = useRef<ViewInstance>(null);
  const busyRef = useRef(false);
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
          setRun({
            rects,
            onDone: () => {
              busyRef.current = false;
              onGrown();
            },
          });
        });
      });
    },
    clear: () => {
      busyRef.current = false;
      setRun(null);
    },
  }), [reduceMotion, windowWidth, insets.top]);

  return (
    <View ref={layerRef} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {run && <GrowingBar run={run} colours={colours} placeholder={placeholder} />}
    </View>
  );
});

function GrowingBar({ run, colours, placeholder }: { run: Run; colours: SearchGrowColours; placeholder: string }) {
  const { rects: { from, to }, onDone } = run;
  const progress = useSharedValue(0);

  // Runs after the bar is mounted, so the first frame drawn is the start of
  // the animation, not a point partway through it.
  useEffect(() => {
    progress.value = withTiming(
      1,
      { duration: SEARCH_GROW_MS, easing: GROW_EASING },
      (finished) => {
        if (finished) runOnJS(onDone)();
      },
    );
  }, [onDone, progress]);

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

  // It drops, then opens (owner, 2026-12-30: "bar drops down"): the circle
  // falls straight down to the bar's row, keeping its right edge, and only
  // then stretches left into the full bar.
  const barStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const drop = interpolate(p, [0, DROP_ENDS], [0, 1], 'clamp');
    const open = interpolate(p, [OPEN_STARTS, 1], [0, 1], 'clamp');
    const fromRight = from.x + from.width;
    const toRight = to.x + to.width;
    const width = from.width + (to.width - from.width) * open;
    const right = fromRight + (toRight - fromRight) * drop;
    return {
      left: right - width,
      top: from.y + (to.y - from.y) * drop,
      width,
      height: from.height + (to.height - from.height) * drop,
      borderRadius: interpolate(open, [0, 1], [from.height / 2, 18]),
      backgroundColor: interpolateColor(p, [0, 1], [colours.iconBg, colours.card]),
    };
  });

  // One icon the whole way: it slides from the middle of the circle to where
  // Search's bar draws its own, shrinking from 18pt to 16pt as it goes.
  const iconStartLeft = (from.width - HOME_ICON) / 2;
  const iconEndLeft = BAR_ICON_LEFT - (HOME_ICON - BAR_ICON) / 2;
  // It stays in the middle of the circle while it drops, and moves over as the bar opens.
  const iconStyle = useAnimatedStyle(() => {
    const open = interpolate(progress.value, [OPEN_STARTS, 1], [0, 1], 'clamp');
    return {
      transform: [
        { translateX: interpolate(open, [0, 1], [iconStartLeft, iconEndLeft]) },
        { scale: interpolate(open, [0, 1], [1, BAR_ICON / HOME_ICON]) },
      ],
    };
  });

  const placeholderStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.6, 1], [0, 1], 'clamp'),
  }));

  return (
    <>
      <ReAnimated.View style={[StyleSheet.absoluteFill, { backgroundColor: colours.bg }, backdropStyle]} />
      <ReAnimated.View style={[styles.bar, barStyle]}>
        <ReAnimated.View style={[styles.slot, iconStyle]}>
          <SearchIcon size={HOME_ICON} color={colours.sub} />
        </ReAnimated.View>
        <ReAnimated.View style={[styles.slot, { left: BAR_TEXT_LEFT, width: to.width - BAR_TEXT_LEFT - BAR_ICON_LEFT }, placeholderStyle]}>
          <Text numberOfLines={1} style={[styles.placeholderText, { color: colours.sub }]}>{placeholder}</Text>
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
