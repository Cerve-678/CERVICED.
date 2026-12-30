// src/features/providers/heroes/BrandBoardHero.tsx
//
// What's left of the Brand board page style (owner, 2026-12-30, round eight)
// after the owner removed the style the same day and kept two of its parts
// for Custom:
//   - Board Rows (serviceLayout 'brandRows'): the services as ruled rows in a
//     rounded tile outlined on the page (ProfilePageStyle's PageSection), each
//     name in their Business Name Font (Shrikhand until they pick one), with
//     its length, price and an arrow in their colour (page/ProviderPageServices).
//   - Colour Tiles (policies 'brandTiles'): the policies as tiles two across
//     in five colours worked out from theirs (heroes/brandBoardColours).

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { DEFAULT_PROVIDER_FONT, PROVIDER_FONTS, resolveProviderFontFamily } from "../../../constants/providerFonts";
import { boardLabelOn, brandBoardPolicyTile, type BrandBoardColours } from "./brandBoardColours";

const BOARD_SANS = "Jost-Regular";
const BOARD_SANS_MEDIUM = "Jost-Medium";
/** The name's face until they pick a Business Name Font: a fat rounded
 *  display face, like the mockup's. */
const BOARD_DEFAULT_FONT = "shrikhand";

/** The tiles' corners and the gaps between them. */
export const BOARD_RADIUS = 18;
const BOARD_GAP = 12;

/** The face Board Rows letters each service's name in: their pick, else its own. */
export interface BoardFace {
  key: string;
  family: string;
}

/** Classic (the default) counts as no pick, as on every style that keeps its
 *  own lettering until one is picked. */
export function brandBoardFace(pickedFont: string | null | undefined): BoardFace {
  const picked = pickedFont && pickedFont !== DEFAULT_PROVIDER_FONT && PROVIDER_FONTS.some(font => font.key === pickedFont);
  const key = picked ? pickedFont : BOARD_DEFAULT_FONT;
  return { key, family: resolveProviderFontFamily(key) };
}

export interface BoardPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | null | undefined;
}

/** The policies as tiles two across, in the five colours in turn. */
export function BrandBoardPolicies({ rows, colours }: { rows: readonly BoardPolicyRow[]; colours: BrandBoardColours }) {
  return (
    <View style={styles.policies}>
      {rows.map((row, index) => {
        const tile = brandBoardPolicyTile(colours, index);
        return (
          <View key={row.label} style={[styles.tile, styles.policy, { backgroundColor: tile.hex }]}>
            <Text style={[styles.label, { color: tile.ink }]}>{row.label.toUpperCase()}</Text>
            <Text style={[styles.policyText, { color: tile.ink }]}>{row.value}</Text>
            {row.notes?.map(note => <Text key={note} style={[styles.policyNote, { color: tile.ink }]}>{note}</Text>)}
            {row.tag ? <Text style={[styles.policyNote, { color: boardLabelOn(colours, tile) }]}>{row.tag}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: BOARD_RADIUS, overflow: "hidden" },
  label: { fontFamily: BOARD_SANS_MEDIUM, fontWeight: "400", fontSize: 11, lineHeight: 15, letterSpacing: 2 },
  policies: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", rowGap: BOARD_GAP },
  policy: { width: "48%", paddingHorizontal: 14, paddingVertical: 16, gap: 8 },
  policyText: { fontFamily: BOARD_SANS, fontWeight: "400", fontSize: 13, lineHeight: 19 },
  policyNote: { fontFamily: BOARD_SANS, fontWeight: "400", fontSize: 12, lineHeight: 17 },
});
