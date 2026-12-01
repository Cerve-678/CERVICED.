// src/features/providers/heroes/MercuryHero.tsx
//
// The Mercury page style (pageStyles hero 'mercuryTop', heading
// 'mercuryTitle'), the first of the chrome styles the owner picked on
// 2026-12-01 from the Pinterest-led mockups ("NOIR", "SMONE", inflated
// "Chrome" type). The first word of the name swells in lowercase liquid
// metal with no dark outline, drops of mercury float round it, and the rest
// of the name, what they do and where sit in spaced caps under it.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChromeDrop, ChromeText } from "./ChromeText";
import { artistNameParts } from "./ArtistHero";

export function MercuryHero({
  name,
  kicker,
  location,
  heroText,
  renderLogo,
  details,
  tick,
}: {
  name: string;
  kicker: string;
  location: string;
  heroText: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
}) {
  const { lead, script: rest } = artistNameParts(name);
  const area = location.split(",")[0]?.trim() ?? "";
  const line = [kicker, area].filter(Boolean).join(" · ").toUpperCase();
  return (
    <View style={styles.wrap}>
      {/* Drops of mercury round the name; decoration only. */}
      <View style={[styles.drop, styles.dropBig]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ChromeDrop size={58} />
      </View>
      <View style={[styles.drop, styles.dropSmall]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ChromeDrop size={30} />
      </View>
      <View style={[styles.drop, styles.dropTiny]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ChromeDrop size={14} />
      </View>
      <View style={styles.logo}>{renderLogo(56)}</View>
      <ChromeText
        text={lead.toLowerCase()}
        accessibilityLabel={name}
        fontFamily="LilitaOne-Regular"
        fontSize={104}
        advance={0.5}
        metal="mercury"
        puff={2}
        depth={3}
        glints={[[0.3, 0.2, 26], [0.74, 0.74, 16]]}
      />
      {rest ? (
        <View style={styles.restRow}>
          <Text style={[styles.rest, { color: heroText }]} numberOfLines={2}>{rest.toUpperCase()}</Text>
          {tick}
        </View>
      ) : (
        <View style={styles.restRow}>{tick}</View>
      )}
      {line ? <Text style={[styles.line, { color: heroText }]} numberOfLines={2}>{line}</Text> : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", paddingTop: 8, marginBottom: 24, paddingHorizontal: 16 },
  drop: { position: "absolute" },
  dropBig: { left: -10, top: 4 },
  dropSmall: { right: 18, top: 150 },
  dropTiny: { right: 70, top: 30 },
  logo: { width: 56, height: 56, marginBottom: 4 },
  restRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 2 },
  rest: { fontFamily: "LilitaOne-Regular", fontSize: 20, lineHeight: 26, letterSpacing: 2, textAlign: "center" },
  line: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 11, lineHeight: 16, letterSpacing: 4, textAlign: "center", marginTop: 6, opacity: 0.75 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16 },
});
