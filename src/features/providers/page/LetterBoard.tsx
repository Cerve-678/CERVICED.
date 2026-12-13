// Custom's Letter Board (owner, 2026-12-13: "add 8 and 10 from service looks
// to custom", mockup 10 on the New service layouts canvas): the services as
// lines of white letters on a black felt board in a wooden frame, like the
// price board on a salon wall, with the group's name spelled across the top.
// The board is the same whatever the page's colours, as a real one would be.
import React from "react";
import { StyleSheet, Text, View } from "react-native";

/** The board's own colours. */
export const BOARD = {
  felt: "#1E1D1C",
  wood: "#A77A50",
  letters: "#F4F1EC",
  sub: "#BDB6AE",
  heading: "#E7B9BC",
} as const;

export function LetterBoard({ heading, children }: { heading: string; children: React.ReactNode }) {
  const name = heading.trim();
  return (
    <View style={styles.board}>
      {name ? (
        <Text style={styles.heading} accessibilityRole="header">
          {`— ${name.toUpperCase()} —`}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    borderWidth: 10,
    borderColor: BOARD.wood,
    borderRadius: 6,
    backgroundColor: BOARD.felt,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  heading: {
    fontFamily: "Oswald-Medium",
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 5,
    textAlign: "center",
    color: BOARD.heading,
    marginBottom: 4,
  },
});
