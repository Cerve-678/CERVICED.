import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { tr } from "../../../i18n";
import { withAlpha } from "../../../constants/providerThemes";

/**
 * "PREVIOUSLY BOOKED" on a service card: a treatment the client had at their
 * last visit with this provider (lastVisitServiceIds). Drawn in the card's
 * own ink, so it belongs to whichever page style it sits in.
 */
export function PreviouslyBookedTag({ ink }: { ink: string }) {
  return (
    <View style={[styles.tag, { backgroundColor: withAlpha(ink, 0.1) }]}>
      <Text style={[styles.text, { color: ink }]} numberOfLines={1}>
        {tr("discover.page.previouslyBooked")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: "flex-start",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    marginTop: 5,
    // Room before the description or note under it.
    marginBottom: 6,
  },
  text: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    letterSpacing: 0.6,
  },
});
