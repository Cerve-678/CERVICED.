// Custom's Card Deck (owner, 2026-12-13: "add 8 and 10 from service looks to
// custom", mockup 8 on the New service layouts canvas): one service card at a
// time, the next ones fanned out behind it, and arrows either side of the dots
// underneath. The owner then asked for it "bigger and swipeable, like a swipe
// stack fan" (2026-12-13): the top card follows a finger, leans as it goes, and
// a long enough drag or a flick throws it off and turns to the next one, while
// the cards behind close up under it. The arrows throw it the same way.
// A thrown card keeps flying over the next one, which is already in place
// underneath from the moment it's let go (owner, 2026-12-13: "flash
// situation" swiping through, when the next card only arrived once the last
// was gone).
// The card itself is the list's own service card, so Book, Waitlist and
// selecting work as everywhere else.
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import ReAnimated, {
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { withAlpha } from "../../../constants/providerThemes";
import { tr } from "../../../i18n";

/** Each side of the top card, left for the fanned cards behind it to show. */
export const DECK_SIDE_ROOM = 12;

/** The top card's photo, height to width: tall, like a playing card's face. */
export const DECK_PHOTO_RATIO = 1.2;

/** Past this many services the dots would run wider than the arrows' row, so it counts instead. */
const MAX_DOTS = 8;

/** How far across, as a share of the card, a drag has to go to throw it. */
export const DECK_THROW_SHARE = 0.25;
/** Or how fast a flick has to be, in points a second. */
export const DECK_THROW_VELOCITY = 700;
/** How far the top card leans, in degrees, dragged a whole card's width. */
const DRAG_LEAN = 14;

/** The fan behind: the near card leans left, the far one right, each a little smaller. */
const NEAR = { tilt: -5, shift: -14, scale: 0.96 };
const FAR = { tilt: 6, shift: 18, scale: 0.92 };

type Step = 1 | -1;

const SETTLE = { damping: 18, stiffness: 220 };
/** How long a thrown card takes to leave. */
const THROW_MS = 260;

/** A card on its way off, still showing what it showed on top. */
type Leaving = { index: number; node: React.ReactNode };

export function ServiceDeck({
  count,
  index,
  onTurn,
  ink,
  faint,
  backTint,
  children,
}: {
  count: number;
  /** The card on top, from 0. */
  index: number;
  /** Turns to that card. Past either end it comes round to the other. */
  onTurn: (index: number) => void;
  /** The page's ink, for the arrows and the dot that's on. */
  ink: string;
  /** The dots that aren't on. */
  faint: string;
  /** The colour the cards behind are washed in. */
  backTint: string;
  /** The top card. */
  children: React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  // How far the top card has been pulled away, 0 to 1: the cards behind
  // close up under it as it goes.
  const pull = useSharedValue(0);
  const throwTop = useRef<((step: Step) => void) | null>(null);
  const [leaving, setLeaving] = useState<Leaving[]>([]);

  const turn = (step: Step) => {
    Haptics.selectionAsync().catch(() => {});
    onTurn((index + step + count) % count);
  };
  // Turns as soon as the card is let go, so the next one is in place under it
  // while it flies, rather than arriving once it has gone.
  const thrown = (step: Step) => {
    const next = (index + step + count) % count;
    // A card still on its way off that this turns back to comes back onto
    // the deck instead, so it's no longer leaving.
    setLeaving(cards => [...cards.filter(card => card.index !== index && card.index !== next), { index, node: children }]);
    turn(step);
  };
  const gone = (cardIndex: number) => setLeaving(cards => cards.filter(card => card.index !== cardIndex));
  // The arrows throw the card the way a swipe would: next goes off to the left.
  const press = (step: Step) => (throwTop.current ? throwTop.current(step) : turn(step));
  // Each card keyed by its place in the list, so the one being thrown keeps
  // its photo and its flight rather than being drawn again, and one turned
  // back to before it has gone comes back in from where it was.
  const cards = [
    { index, node: children, onTop: true },
    ...leaving.filter(card => card.index !== index).map(card => ({ ...card, onTop: false })),
  ];

  const nearStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(pull.value, [0, 1], [NEAR.shift, 0]) },
      { rotate: `${interpolate(pull.value, [0, 1], [NEAR.tilt, 0])}deg` },
      { scale: interpolate(pull.value, [0, 1], [NEAR.scale, 1]) },
    ],
  }));
  const farStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(pull.value, [0, 1], [FAR.shift, NEAR.shift]) },
      { rotate: `${interpolate(pull.value, [0, 1], [FAR.tilt, NEAR.tilt])}deg` },
      { scale: interpolate(pull.value, [0, 1], [FAR.scale, NEAR.scale]) },
    ],
  }));

  return (
    <View>
      <View style={styles.stack} onLayout={e => setWidth(e.nativeEvent.layout.width - DECK_SIDE_ROOM * 2)}>
        {/* One card behind for two services, two for three or more, so the
            deck is never deeper than what's in it. */}
        {count > 2 ? (
          <ReAnimated.View pointerEvents="none" style={[styles.back, { backgroundColor: withAlpha(backTint, 0.18) }, farStyle]} />
        ) : null}
        {count > 1 ? (
          <ReAnimated.View pointerEvents="none" style={[styles.back, { backgroundColor: withAlpha(backTint, 0.3) }, nearStyle]} />
        ) : null}
        {cards.map(card => (
          <DeckCard
            key={card.index}
            cardIndex={card.index}
            onTop={card.onTop}
            width={width}
            pull={pull}
            swipeable={count > 1}
            throwRef={throwTop}
            onThrown={thrown}
            onGone={gone}
          >
            {card.node}
          </DeckCard>
        ))}
      </View>
      {count > 1 ? (
        <View style={styles.controls}>
          <TouchableOpacity
            onPress={() => press(-1)}
            style={[styles.arrow, { borderColor: ink }]}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={tr("discover.page.deckPrevious")}
          >
            <Ionicons name="chevron-back" size={18} color={ink} />
          </TouchableOpacity>
          {count > MAX_DOTS ? (
            <Text style={[styles.count, { color: ink }]}>{`${index + 1} / ${count}`}</Text>
          ) : (
            <View style={styles.dots} accessible accessibilityLabel={`${index + 1} / ${count}`}>
              {Array.from({ length: count }, (_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: i === index ? ink : faint }]} />
              ))}
            </View>
          )}
          <TouchableOpacity
            onPress={() => press(1)}
            style={[styles.arrow, { borderColor: ink }]}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={tr("discover.page.deckNext")}
          >
            <Ionicons name="chevron-forward" size={18} color={ink} />
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

/**
 * One card of the deck. On top it follows a finger sideways and is thrown off
 * past the line; thrown, it flies on over the next card until it's gone.
 */
function DeckCard({
  cardIndex,
  onTop,
  width,
  pull,
  swipeable,
  throwRef,
  onThrown,
  onGone,
  children,
}: {
  cardIndex: number;
  onTop: boolean;
  width: number;
  pull: SharedValue<number>;
  swipeable: boolean;
  throwRef: React.MutableRefObject<((step: Step) => void) | null>;
  onThrown: (step: Step) => void;
  onGone: (cardIndex: number) => void;
  children: React.ReactNode;
}) {
  const x = useSharedValue(0);
  // A new top card rises the last little way onto the deck.
  const rise = useSharedValue(0.96);
  // Whether the fan behind follows this card's drag: not once it's thrown,
  // when the next card has taken its place.
  const leading = useSharedValue(true);

  useEffect(() => {
    if (!onTop) return;
    // On top, new or turned back to: settle square on the deck while the fan
    // behind opens back out.
    leading.value = true;
    rise.value = withTiming(1, { duration: 200 });
    x.value = withSpring(0, SETTLE);
    pull.value = withTiming(0, { duration: 200 });
  }, [onTop, leading, rise, x, pull]);

  useAnimatedReaction(
    () => (leading.value && width > 0 ? Math.min(1, Math.abs(x.value) / width) : -1),
    (share, previous) => {
      if (share >= 0 && previous !== null && share !== previous) pull.value = share;
    },
  );

  // Swiping left brings the next card, so "next" goes off to the left.
  const launch = (step: Step) => {
    "worklet";
    leading.value = false;
    x.value = withTiming(-step * Math.max(width, 1) * 1.4, { duration: THROW_MS }, done => {
      if (done) runOnJS(onGone)(cardIndex);
    });
  };

  useEffect(() => {
    if (!onTop || !swipeable) return;
    const fromArrow = (step: Step) => {
      launch(step);
      onThrown(step);
    };
    throwRef.current = fromArrow;
    return () => {
      if (throwRef.current === fromArrow) throwRef.current = null;
    };
  });

  const pan = Gesture.Pan()
    .enabled(onTop && swipeable && width > 0)
    // Sideways only: an up-or-down drag is left to the page, so it still scrolls.
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onUpdate(e => {
      x.value = e.translationX;
    })
    .onEnd(e => {
      const far = Math.abs(e.translationX) > width * DECK_THROW_SHARE;
      const flicked = Math.abs(e.velocityX) > DECK_THROW_VELOCITY && Math.sign(e.velocityX) === Math.sign(e.translationX);
      if (far || flicked) {
        const step: Step = e.translationX < 0 ? 1 : -1;
        launch(step);
        runOnJS(onThrown)(step);
      } else {
        x.value = withSpring(0, SETTLE);
      }
    });

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { rotate: `${width > 0 ? (x.value / width) * DRAG_LEAN : 0}deg` },
      { scale: rise.value },
    ],
  }));

  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <ReAnimated.View pointerEvents={onTop ? "auto" : "none"} style={[!onTop && styles.leaving, style]}>
        {children}
      </ReAnimated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // Room to the sides for the fanned cards' edges.
  stack: { paddingTop: 6, paddingHorizontal: DECK_SIDE_ROOM },
  back: { position: "absolute", top: 6, bottom: 0, left: DECK_SIDE_ROOM, right: DECK_SIDE_ROOM, borderRadius: 22 },
  // A thrown card, over the one now on top, on its way off.
  leaving: { position: "absolute", top: 6, left: DECK_SIDE_ROOM, right: DECK_SIDE_ROOM },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18, marginTop: 22 },
  arrow: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  count: { fontFamily: "Montserrat-Medium", fontSize: 13, letterSpacing: 0.6 },
});
