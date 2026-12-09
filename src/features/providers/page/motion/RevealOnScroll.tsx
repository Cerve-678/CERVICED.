// Branding → Layout → Rest of the Page: each section of a provider's page
// plays its move once, as the client scrolls it into view (Rise or Unfold).
//
// The client profile provides the scroll position through PageRevealContext.
// Every other place that draws the page (My Profile, previews, the web page)
// has no provider, so the sections there render exactly as before.
//
// Everything runs on the UI thread: the section measures itself against the
// window whenever the page scrolls, so scrolling never re-renders React.
import React, { createContext, useContext, useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  measure,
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
const DURATION: Record<PageRevealContextValue['kind'], number> = { rise: 700, unfold: 800 };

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
      shown.value = withTiming(1, { duration: DURATION[kind], easing: Easing.out(Easing.cubic) });
    },
  );

  const style = useAnimatedStyle((): ViewStyle => {
    const hidden = 1 - shown.value;
    return kind === 'unfold'
      ? { opacity: shown.value, transform: [{ perspective: 900 }, { rotateX: `${hidden * UNFOLD_FROM_DEG}deg` }] }
      : { opacity: shown.value, transform: [{ translateY: hidden * RISE_BY }] };
  });

  return (
    <Animated.View
      ref={ref}
      testID={testID}
      collapsable={false}
      onLayout={() => {
        laidOut.value = laidOut.value + 1;
      }}
      style={[kind === 'unfold' ? styles.fromTopEdge : null, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Unfold swings each section down from its own top edge.
  fromTopEdge: { transformOrigin: 'top' },
});
