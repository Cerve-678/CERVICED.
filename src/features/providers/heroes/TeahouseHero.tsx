// src/features/providers/heroes/TeahouseHero.tsx
//
// What's left of the Teahouse page style (owner, 2026-12-30, round eight,
// after a brown and pink tea-house brand board) after the owner removed the
// style the same day and kept its parts for Custom, with its colours as the
// Teahouse colour set (constants/providerThemes, After Dark):
//   - Panel Rows (serviceLayout 'teahouseRows', buttonShape 'teahouseRow'):
//     the services as rows on a brown panel a step in from the page's sides
//     (ProfilePageStyle's pourPalette), the name in Kufam over its length in
//     Encode Sans, the price on the right in their colour; the row books.
//   - Mint Rows (policies 'teahouseRows'): the policies as soft mint rows,
//     each name in a fixed column on the left.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { accentOnSheet, blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";

const TEAHOUSE_HEAVY = "Kufam-ExtraBold";
export const TEAHOUSE_MEDIUM = "Kufam-Medium";
export const TEAHOUSE_BODY = "EncodeSans-Regular";
export const TEAHOUSE_BODY_MEDIUM = "EncodeSans-Medium";

/** The board's five colours. */
const TEAHOUSE_GROUND = "#231509";
const TEAHOUSE_PANEL = "#482B2B";
const TEAHOUSE_PINK = "#E7C4C5";
const TEAHOUSE_MINT = "#EAF1DC";
const TEAHOUSE_WHITE = "#FDFDFD";
/** The words on the mint rows, as on the mockup. */
const MINT_INK = "#2E2016";

const HEX = /^#[0-9a-f]{6}$/i;

export interface TeahouseColours {
  ground: string;
  /** The brown panel under the services. */
  panel: string;
  /** On the panel: the service's name, its length, its price, the rule between rows. */
  onPanel: { name: string; sub: string; price: string; rule: string };
  mint: string;
  onMint: string;
}

/** Panel Rows' and Mint Rows' colours from their colour, the page's and,
 *  with make-your-own colours, their Card colour (the panel, as every box is). */
export function teahouseColours(accent: string, page: string, card?: string | null, themeCard?: string | null): TeahouseColours {
  const ground = HEX.test(page) ? page : TEAHOUSE_GROUND;
  const theirs = HEX.test(accent) ? accent : TEAHOUSE_PINK;
  const dark = isDarkColor(ground);
  // Their own Card colour when they make their own; a set's own deep card
  // (Teahouse's brown); on a light page a deep shade of their colour, not grey.
  const panel = card && HEX.test(card)
    ? card
    : themeCard && HEX.test(themeCard) && isDarkColor(themeCard)
      ? themeCard
      : ground.toUpperCase() === TEAHOUSE_GROUND
        ? TEAHOUSE_PANEL
        : dark ? blend(ground, "#FFFFFF", 0.12) : blend(theirs, "#000000", 0.68);
  const panelDark = isDarkColor(panel);
  const panelName = panelDark ? TEAHOUSE_WHITE : TEAHOUSE_GROUND;
  const price = accentOnSheet(theirs, panel, 4.5);
  return {
    ground,
    panel,
    onPanel: {
      name: panelName,
      sub: accentOnSheet(blend(theirs, panelName, 0.35), panel, 4.5),
      price,
      rule: withAlpha(price, 0.25),
    },
    mint: TEAHOUSE_MINT,
    onMint: MINT_INK,
  };
}

export interface TeahousePolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

/** The policies as mint rows stacked, the name in a fixed column on the left.
 *  With make-your-own colours the rows are their Card colour (`box`). */
export function TeahousePolicies({ rows, box }: {
  rows: readonly TeahousePolicyRow[];
  /** The rows' fill and words. */
  box: { card: string; ink: string; soft: string };
}) {
  return (
    <View style={styles.policies}>
      {rows.map(row => (
        <View key={row.label} style={[styles.policy, { backgroundColor: box.card }]}>
          <Text style={[styles.policyLabel, { color: box.ink }]}>{row.label.toLowerCase()}</Text>
          <View style={styles.policyWords}>
            <Text style={[styles.policyText, { color: box.ink }]}>{row.value}</Text>
            {row.notes?.map(note => <Text key={note} style={[styles.policyNote, { color: box.soft }]}>{note}</Text>)}
            {row.tag ? <Text style={[styles.policyNote, { color: box.soft }]}>{row.tag}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** The mint rows' own colours, before any Card colour of theirs. */
export function teahousePolicyBox(colours: TeahouseColours): { card: string; ink: string; soft: string } {
  return { card: colours.mint, ink: colours.onMint, soft: colours.onMint };
}

const styles = StyleSheet.create({
  policies: { gap: 8 },
  policy: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
  policyLabel: { width: 84, flexShrink: 0, fontFamily: TEAHOUSE_HEAVY, fontWeight: "400", fontSize: 15, lineHeight: 20 },
  policyWords: { flex: 1, minWidth: 0 },
  policyText: { fontFamily: TEAHOUSE_BODY, fontWeight: "400", fontSize: 13, lineHeight: 21 },
  policyNote: { fontFamily: TEAHOUSE_BODY, fontWeight: "400", fontSize: 12, lineHeight: 18, marginTop: 4 },
});
