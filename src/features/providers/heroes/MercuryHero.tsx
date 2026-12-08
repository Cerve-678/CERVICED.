// src/features/providers/heroes/MercuryHero.tsx
//
// The Mercury page style (pageStyles hero 'mercuryTop', heading
// 'mercuryTitle'), the first of the chrome styles the owner picked on
// 2026-12-01 from the Pinterest-led mockups ("NOIR", "SMONE", inflated
// "Chrome" type). The whole name swells in lowercase liquid metal with no
// dark outline (on two lines when it's long; owner, 2026-12-01: the name
// split into a big first word and small caps read as two names), drops of
// mercury float round it, and what they do and where sit in spaced caps under it.
// The logo sits top left in a ring of polished chrome (owner, 2026-12-01).

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChromeDrop, ChromeSheen, ChromeText } from "./ChromeText";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";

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
  const nameCase = useHeroNameCase();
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
      <View style={styles.logoRing}>
        <ChromeSheen radius={LOGO_RING / 2} />
        <View style={styles.logo}>{renderLogo(LOGO)}</View>
      </View>
      <ChromeText
        text={letterName(name.trim(), "lower", nameCase)}
        accessibilityLabel={name}
        maxLines={2}
        fontFamily="LilitaOne-Regular"
        // Owner, 2026-12-01: smaller than the page's width allows (60), then a bit bigger.
        fontSize={68}
        advance={0.5}
        metal="mercury"
        puff={2}
        depth={3}
        glints={[[0.3, 0.2, 26], [0.74, 0.74, 16]]}
      />
      <View style={styles.lineRow}>
        {line ? <Text style={[styles.line, { color: heroText }]} numberOfLines={2}>{line}</Text> : null}
        {tick}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** The logo, and the chrome ring round it. */
const LOGO = 56;
const LOGO_RING = LOGO + 10;

const styles = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", paddingTop: 8, marginBottom: 24, paddingHorizontal: 16 },
  drop: { position: "absolute" },
  dropBig: { right: -10, top: 4 },
  dropSmall: { right: 18, top: 150 },
  dropTiny: { left: LOGO_RING + 28, top: 26 },
  logoRing: {
    alignSelf: "flex-start", width: LOGO_RING, height: LOGO_RING, borderRadius: LOGO_RING / 2,
    alignItems: "center", justifyContent: "center", marginBottom: 4,
    borderWidth: 1, borderColor: "#2B3036",
  },
  logo: { width: LOGO, height: LOGO },
  lineRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 4 },
  line: { flexShrink: 1, fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 11, lineHeight: 16, letterSpacing: 4, textAlign: "center", opacity: 0.75 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16 },
});
