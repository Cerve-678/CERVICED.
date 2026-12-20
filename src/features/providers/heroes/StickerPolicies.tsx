// src/features/providers/heroes/StickerPolicies.tsx
//
// Custom's Numbered Stickers (policies 'dieCutNumbered'): the policies two
// across on die-cut white stickers, tilting in turn, each numbered in a circle
// of their colour. After the "steal my fonts" collage the owner sent on
// 2026-12-19, for its deposit section (design canvas "Page styles: round
// five", artboard Sticker; references in .claude/handoffs/round5/). Its top was
// in Custom too for a day; the owner took it out on 2026-12-20.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { blend, isDarkColor } from "../../../constants/providerThemes";

export const STICKER_BODY = "Jost-Regular";
export const STICKER_MEDIUM = "Jost-Medium";

const HEX = /^#[0-9a-f]{6}$/i;

const inkOn = (fill: string) => (isDarkColor(fill) ? "#FFFFFF" : "#1C1B1F");

export interface StickerColours {
  ink: string;
  soft: string;
  /** A sticker's face; its edge is always white. */
  card: string;
  accent: string;
  onAccent: string;
}

/** The stickers' colours from their colour and the page's. */
export function stickerColours(accent: string, page: string): StickerColours {
  const ground = HEX.test(page) ? page : "#E9E8EC";
  const theirs = HEX.test(accent) ? accent : "#5FE1E8";
  const dark = isDarkColor(ground);
  return {
    ink: dark ? "#F2F1F4" : "#1C1B1F",
    soft: dark ? "#B9B7BF" : "#55535B",
    card: dark ? blend(ground, "#FFFFFF", 0.08) : "#FFFFFF",
    accent: theirs,
    onAccent: inkOn(theirs),
  };
}

export interface StickerPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

const STICKER_TILTS = ["-1.5deg", "1.2deg", "1deg", "-1.2deg"] as const;

/** The policies two across on die-cut white stickers, tilting in turn, each
 *  numbered in a circle of their colour (the deposit, as on the poster, first
 *  when it's first). */
export function StickerPolicies({ rows, colours }: { rows: readonly StickerPolicyRow[]; colours: StickerColours }) {
  return (
    <View style={styles.stickers}>
      {rows.map((row, index) => (
        <View
          key={row.label}
          style={[styles.sticker, { backgroundColor: colours.card, transform: [{ rotate: STICKER_TILTS[index % STICKER_TILTS.length]! }] }]}
        >
          <View style={[styles.number, { backgroundColor: colours.accent }]}>
            <Text style={[styles.numberText, { color: colours.onAccent }]}>{index + 1}</Text>
          </View>
          <Text style={[styles.stickerTitle, { color: colours.ink }]}>{row.label}</Text>
          <Text style={[styles.stickerText, { color: colours.soft }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.stickerText, { color: colours.soft }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.stickerText, styles.stickerTag, { color: colours.ink }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stickers: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 30, paddingTop: 18 },
  sticker: {
    width: "47.5%", borderWidth: 6, borderColor: "#FFFFFF", borderRadius: 28, paddingTop: 30, paddingHorizontal: 14, paddingBottom: 16,
    shadowColor: "#000000", shadowOpacity: 0.14, shadowRadius: 11, shadowOffset: { width: 0, height: 10 }, elevation: 4,
  },
  number: {
    position: "absolute", left: 12, top: -18, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: "#FFFFFF",
    alignItems: "center", justifyContent: "center",
  },
  numberText: { fontFamily: STICKER_MEDIUM, fontSize: 15, lineHeight: 19 },
  stickerTitle: { fontFamily: STICKER_MEDIUM, fontSize: 14, lineHeight: 19 },
  stickerText: { fontFamily: STICKER_BODY, fontSize: 12.5, lineHeight: 18, marginTop: 6 },
  stickerTag: { fontFamily: STICKER_MEDIUM },
});
