// Home's search icon grows into Search's search bar.
//
// Tapping the round icon pops it (PopPressable on Home), then grows it straight
// into a bar the exact size and spot of Search's own bar. Search opens just
// before the grow starts (owner, 2026-12-30: the header and everything else
// "sort of loads after"), fading in underneath while the bar grows, so its
// header, chips and results arrive with the bar rather than after it, and
// its results start loading sooner. It plays on the way in only: coming
// back, Home is simply there again. With Reduce Motion on, Search just opens.
//
// The growing bar lives in SearchGrowLayer, drawn once above every screen
// (RootNavigation), because it has to stay on top while Search covers Home.
// Search keeps its own bar hidden while searchBarCovered is 1, and the grown
// bar shows only while it is 1, so flipping it to 0 swaps one for the other
// in the same frame. That happens once the bar has landed AND Search has
// finished fading in (searchPageShown), never before.
//
// While it grows, Home softly blurs behind it (SearchGrowBlur).
//
// What keeps it smooth:
// - The layer keeps its own state, so starting a grow redraws this small
//   layer, never the whole of Home (the bar used to appear half-grown).
// - Search is opened first, as the finger lifts off the icon, and the bar only
//   starts growing once Search's page has been built (searchPageMounted).
//   Building Search used to land partway through the grow and hold it still
//   (owner, 2026-12-30: it opened "the search bar in the middle for a sec
//   before taking it to its position"); now nothing heavy is built while
//   the bar moves, and Search still fades in alongside it.
// - The clock starts once the bar is on screen (GrowingBar's effect), so
//   the first frame drawn is the start of the grow.
//
// Home's icon, the grown bar and Search's own bar all draw the same
// magnifying glass (IconLibrary's SearchIcon), so the icon never changes on
// the way (owner, 2026-12-30). Search's bar used TabIcon's, which only fills
// its path and so draws a dot, and the glass turned into it on landing.

import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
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
import { searchBarCovered, searchGrowProgress } from './searchBarCover';
import { searchGrowFrame } from './searchGrowFrame';

const SEARCH_GROW_MS = 300;
// Changes fastest at the start and settles gently: the icon starts turning
// into the bar the moment it's tapped, rather than sitting as a dot first
// (owner, 2026-12-30: it "changes from the dot too late").
const GROW_EASING = Easing.bezier(0.2, 0.7, 0.2, 1);
// Inside the bar, matching SearchScreen's searchBar: 14pt padding, a 16pt
// icon, then a 10pt gap before the text.
// Home's own search icon is 16 too (HomeScreen iconBtn).
const HOME_ICON = 16;
const BAR_ICON = 16;
const BAR_ICON_LEFT = 14;
const BAR_TEXT_LEFT = 40;

// The colours the grown bar has to match on both ends: Home's icon circle
// and Search's bar.
export interface SearchGrowColours {
  iconBg: string;
  card: string;
  sub: string;
}

interface Run {
  from: ScreenRect;
  to: ScreenRect;
  colours: SearchGrowColours;
  placeholder: string;
}

interface LayerHandle {
  grow: (
    iconRef: React.RefObject<ViewInstance | null>,
    colours: SearchGrowColours,
    placeholder: string,
    open: () => void,
  ) => void;
}

// The one layer on screen, and where a grow is up to.
let layer: LayerHandle | null = null;
let landed = false;
let pageShown = false;
let clearRun: (() => void) | null = null;
let fallback: ReturnType<typeof setTimeout> | null = null;
// If Search never says it has finished fading in, show its bar anyway this
// long after the grow lands.
const PAGE_WAIT_MS = 300;
// The grow waiting for Search's page to be built, and how long it waits at
// most before growing anyway.
let pendingStart: (() => void) | null = null;
let startFallback: ReturnType<typeof setTimeout> | null = null;
const MOUNT_WAIT_MS = 250;

// Who wants to know when a grow starts and ends (SearchGrowBlur).
const growListeners = new Set<(growing: boolean) => void>();
function tellGrowing(growing: boolean): void {
  growListeners.forEach((listener) => listener(growing));
}

/** Calls back with true when a grow starts and false once it has handed over. */
export function onSearchGrowChange(listener: (growing: boolean) => void): () => void {
  growListeners.add(listener);
  return () => {
    growListeners.delete(listener);
  };
}

function handOver(): void {
  if (fallback) clearTimeout(fallback);
  fallback = null;
  searchBarCovered.value = 0;
  searchGrowProgress.value = 0;
  landed = false;
  pageShown = false;
  clearRun?.();
  tellGrowing(false);
}

/** The grown bar has reached Search's bar (exported for tests). */
export function growLanded(): void {
  landed = true;
  if (pageShown) handOver();
  else fallback = setTimeout(handOver, PAGE_WAIT_MS);
}

/**
 * Search calls this once its page has been built, which starts a grow that
 * is waiting on it. Does nothing when Search was opened some other way.
 */
export function searchPageMounted(): void {
  if (startFallback) clearTimeout(startFallback);
  startFallback = null;
  const start = pendingStart;
  pendingStart = null;
  start?.();
}

/** Search calls this once its opening fade has finished. */
export function searchPageShown(): void {
  pageShown = true;
  if (landed) handOver();
}

/**
 * Grows Home's search icon into Search's bar and opens Search underneath it.
 * Opens Search straight away if the layer isn't there or motion is reduced.
 */
export function growSearchFromIcon(
  iconRef: React.RefObject<ViewInstance | null>,
  colours: SearchGrowColours,
  placeholder: string,
  open: () => void,
): void {
  if (layer) layer.grow(iconRef, colours, placeholder, open);
  else open();
}

export function SearchGrowLayer() {
  const [run, setRun] = useState<Run | null>(null);
  const reduceMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const handle = useMemo<LayerHandle>(() => ({
    grow: (iconRef, colours, placeholder, open) => {
      const icon = iconRef.current;
      if (run || pendingStart || reduceMotion || !icon) {
        open();
        return;
      }
      // This layer fills the window, so window terms are its own terms.
      icon.measureInWindow((x, y, width, height) => {
        if (!width || !height) {
          open();
          return;
        }
        landed = false;
        pageShown = false;
        searchGrowProgress.value = 0;
        // Set before Search or the bar is drawn: Search's bar stays hidden
        // from its first frame, and the grown bar shows from its own (it
        // takes its opacity from this) instead of blinking in a frame late.
        searchBarCovered.value = 1;
        tellGrowing(true);
        const next: Run = {
          from: { x, y, width, height },
          to: searchBarTarget(windowWidth, insets.top, Platform.OS),
          colours,
          placeholder,
        };
        // Ready before Search opens, since Search may say it's built before
        // open() returns.
        pendingStart = () => setRun(next);
        startFallback = setTimeout(searchPageMounted, MOUNT_WAIT_MS);
        open();
      });
    },
  }), [run, reduceMotion, windowWidth, insets.top]);

  useEffect(() => {
    layer = handle;
    clearRun = () => setRun(null);
    return () => {
      if (layer === handle) {
        layer = null;
        clearRun = null;
        if (startFallback) clearTimeout(startFallback);
        startFallback = null;
        pendingStart = null;
      }
    };
  }, [handle]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {run && <GrowingBar run={run} />}
    </View>
  );
}

function GrowingBar({ run }: { run: Run }) {
  const { from, to, colours, placeholder } = run;
  // Shared, so Home's soft blur (SearchGrowBlur) moves in step with it.
  const progress = searchGrowProgress;

  // Runs after the bar is mounted, so the first frame drawn is the start of
  // the animation, not a point partway through it.
  useEffect(() => {
    progress.value = withTiming(1, { duration: SEARCH_GROW_MS, easing: GROW_EASING }, () => {
      runOnJS(growLanded)();
    });
  }, [progress]);

  return <Bar progress={progress} from={from} to={to} colours={colours} placeholder={placeholder} />;
}

function Bar({ progress, from, to, colours, placeholder }: {
  progress: SharedValue<number>;
  from: ScreenRect;
  to: ScreenRect;
  colours: SearchGrowColours;
  placeholder: string;
}) {
  // Every edge moves at once from the icon to the bar (searchGrowFrame).
  const barStyle = useAnimatedStyle(() => {
    const frame = searchGrowFrame(from, to, progress.value);
    return {
      left: frame.left,
      top: frame.top,
      width: frame.width,
      height: frame.height,
      borderRadius: interpolate(frame.open, [0, 1], [from.height / 2, 18]),
      // Gone the same frame Search's own bar shows (searchBarCovered).
      opacity: searchBarCovered.value,
      backgroundColor: interpolateColor(progress.value, [0, 1], [colours.iconBg, colours.card]),
    };
  });

  // One icon the whole way: it slides from the middle of the circle to where
  // Search's bar draws its own, shrinking from 18pt to 16pt as it goes.
  const iconStartLeft = (from.width - HOME_ICON) / 2;
  const iconEndLeft = BAR_ICON_LEFT - (HOME_ICON - BAR_ICON) / 2;
  const iconStyle = useAnimatedStyle(() => {
    const open = progress.value;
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
    <ReAnimated.View style={[styles.bar, barStyle]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ReAnimated.View style={[styles.slot, iconStyle]}>
          <SearchIcon size={HOME_ICON} color={colours.sub} />
        </ReAnimated.View>
        <ReAnimated.View style={[styles.slot, { left: BAR_TEXT_LEFT, width: to.width - BAR_TEXT_LEFT - BAR_ICON_LEFT }, placeholderStyle]}>
          {/* A text box's placeholder, styled as Search's own, not plain Text:
              the two sit a little differently, so the words used to shift
              once the bars swapped (owner, 2026-12-30: "the text in the
              search bar adjusts after landing"). */}
          <TextInput
            editable={false}
            placeholder={placeholder}
            placeholderTextColor={colours.sub}
            style={styles.placeholderInput}
          />
        </ReAnimated.View>
    </ReAnimated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', overflow: 'hidden' },
  slot: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  // Matches SearchScreen's searchInput (fontSize 15) plus its inline Jura.
  placeholderInput: { fontSize: 15, fontFamily: 'Jura-VariableFont_wght' },
});
