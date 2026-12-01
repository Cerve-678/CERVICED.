// src/features/providers/heroes/ObjectHero.tsx
//
// The Object page style (pageStyles hero 'objectTop', heading 'objectTitle'),
// picked by the owner on 2026-12-01 from the Pinterest-led chrome mockups
// (the "OBJECT" landing pages with metallic elements). The owner asked for it
// WITHOUT the chrome blob over the name, so the top is the editorial part
// alone: a small logo and their area on one line, the first word of the name
// enormous in condensed caps the width of the page, then what they do and
// the rest of the name in small type underneath. The chrome stays as a small
// drop of metal beside each section's number (ProfilePageStyle).

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { artistNameParts } from "./ArtistHero";

export function ObjectHero({
  name,
  kicker,
  location,
  heroText,
  renderLogo,
  details,
  tick,
  pickedNameStyle,
}: {
  name: string;
  kicker: string;
  location: string;
  heroText: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Their Business Name Font for the big word, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const { lead, script: rest } = artistNameParts(name);
  const area = location.split(",")[0]?.trim() ?? "";
  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.logo}>{renderLogo(34)}</View>
        {area ? <Text style={[styles.small, { color: heroText }]} numberOfLines={1}>{area.toUpperCase()}</Text> : null}
      </View>
      <Text
        style={[styles.big, { color: heroText }, pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.3}
        accessibilityRole="header"
        accessibilityLabel={name}
      >
        {lead.toUpperCase()}
      </Text>
      <View style={styles.metaRow}>
        <View style={styles.metaLeft}>
          {rest ? <Text style={[styles.metaBold, { color: heroText }]} numberOfLines={2}>{rest}</Text> : null}
          {kicker ? <Text style={[styles.meta, { color: heroText }]} numberOfLines={2}>{kicker}</Text> : null}
        </View>
        {tick}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingTop: 6, marginBottom: 22, paddingHorizontal: 18 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 34, height: 34 },
  small: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 11, letterSpacing: 2.4, opacity: 0.8 },
  // Enormous, the width of the page; the line height is tight so it sits like a poster.
  big: { fontFamily: "Anton-Regular", fontSize: 168, lineHeight: 188, letterSpacing: -1, marginTop: 6, textAlign: "center" },
  metaRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginTop: 2 },
  metaLeft: { flex: 1 },
  metaBold: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 14, lineHeight: 20 },
  meta: { fontFamily: "Jura-VariableFont_wght", fontSize: 12, lineHeight: 18, opacity: 0.75 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16 },
});
