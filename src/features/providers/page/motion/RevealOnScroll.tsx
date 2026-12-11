// Branding → Layout → Section Reveal: each section of a provider's page
// plays its move once, as the client scrolls it into view (Rise, Sharpen,
// Unfold, Dealt in or Iris).
//
// The client profile provides the scroll position through PageRevealContext.
// Every other place that draws the page (My Profile, previews, the web page)
// has no provider, so the sections there render exactly as before.
//
// Everything runs on the UI thread: the section measures itself against the
// window whenever the page scrolls, so scrolling never re-renders React.
import React, { createContext, useContext, useEffect, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  measure,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { PageReveal } from '../../../../constants/pageMotion';

export interface PageRevealContextValue {
  /** The page's scroll offset, written by the screen's scroll handler. */
  scrollY: SharedValue<number>;
  /** 1 once sections may play: after the intro has cleared, or at once without one. */
  enabled: SharedValue<number>;
  /** The window's height: a section plays once its top is inside it. */
  viewportHeight: number;
  kind: Exclude<PageReveal, 'still'>;
}

export const PageRevealContext = createContext<PageRevealContextValue | null>(null);

/** A section plays when its top comes up past this share of the window. */
const PLAY_AT = 0.92;
const RISE_BY = 24;
const UNFOLD_FROM_DEG = -70;
/** Sharpen settles each section from a little larger as it fades in. It had a
 *  native blur over each section too, until the owner saw it distort the
 *  sections on a phone (2026-12-10): iOS draws a blur view wrongly inside a
 *  view that is fading or scaling, which is exactly what a section does. */
const SHARPEN_FROM_SCALE = 1.04;
/** Dealt in: each section comes up from below like a print dealt onto the
 *  page, tilted and a little off to one side, and straightens as it lands. */
const DEAL_FROM_Y = 120;
const DEAL_FROM_X = 22;
const DEAL_FROM_DEG = 5;
/** Iris: each section opens out from a small oval in its middle. The window
 *  starts this share of the section's width and height. */
const IRIS_FROM_WIDTH = 0.3;
const IRIS_FROM_HEIGHT = 0.22;
const DURATION: Record<PageRevealContextValue['kind'], number> = { rise: 700, sharpen: 900, unfold: 800, dealtIn: 650, iris: 900 };

/** Dealt in tilts sections alternately left and right, by a little more or
 *  less each time, like prints dealt by hand. */
let dealCount = 0;
const DEAL_TILTS = [-1, 0.7, -0.6, 1, -0.85, 0.6];
function nextDealTilt(): number {
  dealCount += 1;
  return DEAL_TILTS[dealCount % DEAL_TILTS.length] ?? 1;
}

interface RevealOnScrollProps {
  children: React.ReactNode;
  /** False while the section's own data is still loading (photos, reviews,
   *  hours): it waits, then plays where it sits once the content is in. */
  ready?: boolean;
  testID?: string | undefined;
}

export function RevealOnScroll({ children, ready = true, testID }: RevealOnScrollProps) {
  const reveal = useContext(PageRevealContext);
  if (!reveal) return <View testID={testID}>{children}</View>;
  return (
    <RevealingSection reveal={reveal} ready={ready} testID={testID}>
      {children}
    </RevealingSection>
  );
}

function RevealingSection({ reveal, ready, testID, children }: RevealOnScrollProps & { reveal: PageRevealContextValue; ready: boolean }) {
  const { scrollY, enabled, viewportHeight, kind } = reveal;
  const ref = useAnimatedRef<Animated.View>();
  const shown = useSharedValue(0);
  const played = useSharedValue(false);
  const isReady = useSharedValue(ready);
  const laidOut = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const [tilt] = useState(nextDealTilt);
  // Iris clips the section to its opening oval, then lets go once it's fully
  // open, so nothing that hangs outside the section (a shadow) stays cut off.
  const [irisOpen, setIrisOpen] = useState(false);
  useEffect(() => {
    isReady.value = ready;
  }, [isReady, ready]);

  // One number, so the reaction only runs when it changes: -1 for good once
  // the section has played, -2 while it can't play yet, else the offset.
  useAnimatedReaction(
    () => (played.value ? -1 : enabled.value && isReady.value && laidOut.value ? scrollY.value + laidOut.value * 1e-6 : -2),
    (now) => {
      if (now < 0) return;
      const box = measure(ref);
      if (!box || box.pageY > viewportHeight * PLAY_AT) return;
      played.value = true;
      shown.value = withTiming(1, { duration: DURATION[kind], easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && kind === 'iris') runOnJS(setIrisOpen)(true);
      });
    },
  );

  const style = useAnimatedStyle((): ViewStyle => {
    const hidden = 1 - shown.value;
    if (kind === 'unfold') return { opacity: shown.value, transform: [{ perspective: 900 }, { rotateX: `${hidden * UNFOLD_FROM_DEG}deg` }] };
    if (kind === 'sharpen') return { opacity: shown.value, transform: [{ scale: 1 + hidden * (SHARPEN_FROM_SCALE - 1) }] };
    if (kind === 'dealtIn') {
      return {
        opacity: Math.min(1, shown.value * 2),
        transform: [
          { translateX: hidden * DEAL_FROM_X * tilt },
          { translateY: hidden * DEAL_FROM_Y },
          { rotate: `${hidden * DEAL_FROM_DEG * tilt}deg` },
        ],
      };
    }
    if (kind === 'iris') {
      // The section's own box is the window: it's scaled down to the oval and
      // its corners rounded into one, while the content inside is scaled back
      // up by the same amount (below), so the page itself never moves or
      // stretches, only the window onto it opens.
      const sx = 1 - hidden * (1 - IRIS_FROM_WIDTH);
      const sy = 1 - hidden * (1 - IRIS_FROM_HEIGHT);
      return {
        opacity: Math.min(1, shown.value * 3),
        // Fully round until it's nearly open, so it reads as an oval, then
        // the corners square off into the section's own edges.
        borderRadius: Math.min(1, hidden * 2.2) * Math.min(width.value, height.value) / 2,
        transform: [{ scaleX: sx }, { scaleY: sy }],
      };
    }
    return { opacity: shown.value, transform: [{ translateY: hidden * RISE_BY }] };
  });

  // Iris's content, scaled back up inside the window so it stays put.
  const irisContent = useAnimatedStyle((): ViewStyle => {
    const hidden = 1 - shown.value;
    return {
      transform: [
        { scaleX: 1 / (1 - hidden * (1 - IRIS_FROM_WIDTH)) },
        { scaleY: 1 / (1 - hidden * (1 - IRIS_FROM_HEIGHT)) },
      ],
    };
  });
  const iris = kind === 'iris';


  return (
    <Animated.View
      ref={ref}
      testID={testID}
      collapsable={false}
      onLayout={(event) => {
        width.value = event.nativeEvent.layout.width;
        height.value = event.nativeEvent.layout.height;
        laidOut.value = laidOut.value + 1;
      }}
      style={[kind === 'unfold' ? styles.fromTopEdge : null, iris && !irisOpen ? styles.clipped : null, style]}
    >
      {iris ? <Animated.View style={irisContent}>{children}</Animated.View> : children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Unfold swings each section down from its own top edge.
  fromTopEdge: { transformOrigin: 'top' },
  clipped: { overflow: 'hidden' },
});
