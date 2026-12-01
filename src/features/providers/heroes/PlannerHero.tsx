// src/features/providers/heroes/PlannerHero.tsx
//
// The Planner page style's hero (pageStyles hero 'plannerCover'), the fifth
// of the stationery mockups the owner picked on 2026-12-01: the page as a
// diary. What they do as a small overline, the name in a big script on the
// left, their area, their About, then the usual details. Coloured tabs run
// down the right edge like a diary's section tabs; they carry no words, so
// nobody mistakes them for buttons.

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { withAlpha } from "../../../constants/providerThemes";

/** Each diary tab's height and strength of the accent, top to bottom. */
const TABS: readonly { height: number; alpha: number }[] = [
  { height: 74, alpha: 1 },
  { height: 58, alpha: 0.6 },
  { height: 66, alpha: 0.38 },
  { height: 50, alpha: 0.22 },
];

export function PlannerHero({
  name,
  kicker,
  location,
  heroText,
  heroSub,
  accent,
  shadow,
  about,
  details,
  tick,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  heroText: string;
  heroSub: string;
  /** The accent, lifted on a dark hero: the tabs. */
  accent: string;
  /** The hero's text shadow over a dark photo, or null. */
  shadow: TextStyle | null;
  /** Their About: Planner carries it on the cover. */
  about: React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.cover}>
        <View style={styles.text}>
          {kicker ? <Text style={[styles.overline, { color: heroSub }, shadow]} numberOfLines={2}>{kicker}</Text> : null}
          <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
            <Text style={[styles.name, { color: heroText }, shadow]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5}>
              {name}
            </Text>
            {tick}
          </View>
          {location ? <Text style={[styles.location, { color: heroSub }, shadow]} numberOfLines={2}>{location.toUpperCase()}</Text> : null}
          <View style={styles.about}>{about}</View>
        </View>
        <View style={styles.tabs} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {TABS.map(tab => (
            <View key={tab.height} style={[styles.tab, { height: tab.height, backgroundColor: withAlpha(accent, tab.alpha) }]} />
          ))}
        </View>
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", marginTop: 4, marginBottom: 26 },
  // The tabs share the cover's row, so they sit at its right edge wherever
  // the top is drawn (the profile, Branding's preview, the website).
  cover: { flexDirection: "row", alignItems: "flex-start", paddingLeft: 8 },
  text: { flex: 1, minWidth: 0, paddingRight: 12 },
  tabs: { gap: 6, marginTop: 6 },
  tab: { width: 20, borderTopLeftRadius: 8, borderBottomLeftRadius: 8 },
  overline: { fontFamily: "JosefinSans_600SemiBold", fontSize: 9.5, lineHeight: 14, letterSpacing: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  // Great Vibes' loops reach past its letters and RN clips outside the box:
  // a 1.5× line and room either side, the left room taken back.
  name: { fontFamily: "GreatVibes_400Regular", fontSize: 62, lineHeight: 94, paddingHorizontal: 14, marginLeft: -14, flexShrink: 1 },
  location: { fontFamily: "JosefinSans_400Regular", fontSize: 10, lineHeight: 15, letterSpacing: 2.4, marginTop: -4 },
  about: { marginTop: 14 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
});
