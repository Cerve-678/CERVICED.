// Custom's Card Deck (owner, 2026-12-13: "add 8 and 10 from service looks to
// custom", mockup 8 on the New service layouts canvas): one service card at a
// time, the next ones tilted behind it like a deck, and arrows either side of
// the dots underneath to turn through them. The card itself is the list's
// own service card, so Book, Waitlist and selecting work as everywhere else.
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { withAlpha } from "../../../constants/providerThemes";
import { tr } from "../../../i18n";

/** Each side of the top card, left for the corners of the tilted ones behind. */
export const DECK_SIDE_ROOM = 6;

/** Past this many services the dots would run wider than the arrows' row, so it counts instead. */
const MAX_DOTS = 8;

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
  const turn = (step: number) => {
    Haptics.selectionAsync().catch(() => {});
    onTurn((index + step + count) % count);
  };
  return (
    <View>
      <View style={styles.stack}>
        {/* One card behind for two services, two for three or more, so the
            deck is never deeper than what's in it. */}
        {count > 2 ? <View pointerEvents="none" style={[styles.back, styles.backFar, { backgroundColor: withAlpha(backTint, 0.18) }]} /> : null}
        {count > 1 ? <View pointerEvents="none" style={[styles.back, styles.backNear, { backgroundColor: withAlpha(backTint, 0.3) }]} /> : null}
        {children}
      </View>
      {count > 1 ? (
        <View style={styles.controls}>
          <TouchableOpacity
            onPress={() => turn(-1)}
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
            onPress={() => turn(1)}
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

const styles = StyleSheet.create({
  // Room above and to the sides for the tilted cards' corners.
  stack: { paddingTop: 10, paddingHorizontal: DECK_SIDE_ROOM },
  back: { position: "absolute", top: 10, bottom: 0, left: DECK_SIDE_ROOM, right: DECK_SIDE_ROOM, borderRadius: 22 },
  backNear: { transform: [{ rotate: "-3deg" }] },
  backFar: { transform: [{ rotate: "4deg" }], top: 18, left: DECK_SIDE_ROOM + 8, right: DECK_SIDE_ROOM + 8 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18, marginTop: 18 },
  arrow: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  count: { fontFamily: "Montserrat-Medium", fontSize: 13, letterSpacing: 0.6 },
});
