// src/features/providers/heroes/TypesetHero.tsx
//
// The Typeset page style's top (pageStyles hero 'typeTop'): Collage without
// the photos (owner, 2026-12-02: "one similar to collage, text"). The whole
// name in Collage's thin, very widely spaced capitals, set straight on the
// page between a heavy rule and a fine one, what they do and where in small
// heavy capitals under it, then the stars and the rest on one line with the
// logo on the right, as on Collage. Everything under the top is Collage's.

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { collageTagline } from "./CollageHero";

/** The name's size: as big as Collage's over its photos, a touch bigger with the room the page gives. */
export function typesetNameSize(name: string): number {
  const length = name.trim().length;
  return length <= 10 ? 34 : length <= 16 ? 28 : 23;
}

export function TypesetHero({
  name,
  phrase,
  location,
  heroText,
  heroSub,
  pickedNameStyle,
  pickedNameScript = false,
  renderLogo,
  tick,
  details,
}: {
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  heroText: string;
  heroSub: string;
  /** Their Business Name Font, once they pick one. */
  pickedNameStyle: TextStyle | null;
  /** The picked font is a handwritten script: the name as they wrote it, without the spaced capitals. */
  pickedNameScript?: boolean;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameSize = typesetNameSize(name);
  const tagline = collageTagline(phrase, location).toUpperCase();
  const script = !!pickedNameStyle && pickedNameScript;
  return (
    <View style={styles.wrap}>
      <View style={[styles.heavyRule, { backgroundColor: heroText }]} />
      <View style={styles.nameWrap} accessible accessibilityRole="header" accessibilityLabel={name}>
        <Text
          style={
            script
              ? [styles.name, styles.scriptName, { color: heroText }, pickedNameStyle]
              : [
                  styles.name,
                  { color: heroText, fontSize: nameSize, lineHeight: Math.round(nameSize * 1.3), letterSpacing: nameSize * 0.34 },
                  pickedNameStyle && { fontFamily: pickedNameStyle.fontFamily },
                ]
          }
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {script ? name : name.toUpperCase()}
        </Text>
      </View>
      <View style={[styles.fineRule, { backgroundColor: heroText }]} />
      {tagline ? <Text style={[styles.tagline, { color: heroSub }]} numberOfLines={2}>{tagline}</Text> : null}
      <View style={styles.foot}>
        <View style={styles.footDetails}>{details}</View>
        <View style={[styles.tickRow, styles.logoRaised]}>{tick}{renderLogo(52)}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingTop: 8, paddingBottom: 22, paddingHorizontal: 16 },
  heavyRule: { height: 4, alignSelf: "stretch" },
  nameWrap: { alignItems: "center", paddingVertical: 18 },
  // The spacing also trails the last letter, so it's padded back on the left to stay centred.
  name: { fontFamily: "Jost-Light", textAlign: "center", paddingLeft: 8 },
  // A script's loops reach past its letters: room either side so a phone doesn't crop them.
  scriptName: { paddingHorizontal: 14 },
  fineRule: { height: StyleSheet.hairlineWidth * 2, alignSelf: "stretch" },
  tagline: { fontFamily: "Archivo-ExtraBold", fontSize: 10, lineHeight: 14, letterSpacing: 1.2, textAlign: "center", marginTop: 10 },
  // The details on the left, the logo on the right, on one line (Collage's foot).
  foot: { flexDirection: "row", alignItems: "center", marginTop: 18, gap: 12 },
  footDetails: { flex: 1, minWidth: 0, alignItems: "flex-start", gap: 8 },
  tickRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  logoRaised: { alignSelf: "flex-start", marginTop: -6 },
});
