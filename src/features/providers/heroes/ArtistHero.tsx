// src/features/providers/heroes/ArtistHero.tsx
//
// The Artist page style's hero (pageStyles hero 'artistSpotlight'), from the
// first of the Acuity booking-page templates the owner sent on 2026-12-01
// ("LASHED by Medea"). Like Sheer (owner, 2026-12-01), the page is a veil:
// their background photo stays behind the whole profile under a dark veil
// (VeilBackdrop, drawn by the profile and the preview), so this top has no
// photo of its own. The first word of the name sits in thin, widely spaced
// Cormorant capitals with the rest glowing in an Allura script across it,
// then what they do in spaced accent caps and the usual details. "Meet your
// artist" opens the tall oval of glass under it (cards 'oval'), as in the
// template, rather than sitting up here.

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { GlowText } from "./NeonHero";
import { blend, withAlpha } from "../../../constants/providerThemes";

/** The glowing outline of Artist's ovals, the top and the content
 *  (ovalSheetStyle): the accent lifted a little, with a soft glow round it. */
export function artistOvalOutline(accent: string) {
  return {
    borderWidth: 1.2,
    borderColor: withAlpha(blend(accent, "#FFFFFF", 0.25), 0.7),
    shadowColor: accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 16,
  } as const;
}

/** The name split for the top: the first word in capitals, the rest in script ("" for a one-word name). */
export function artistNameParts(name: string): { lead: string; script: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { lead: words[0] ?? "", script: words.slice(1).join(" ") };
}

export function ArtistHero({
  name,
  kicker,
  heroText,
  heroIsDark,
  accent,
  shadow,
  details,
  tick,
  pickedNameStyle,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  heroText: string;
  heroIsDark: boolean;
  accent: string;
  /** The hero's text shadow over a dark photo, or null. */
  shadow: TextStyle | null;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Their Business Name Font for the capitals, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const { lead, script } = artistNameParts(name);
  const leadSize = lead.length <= 5 ? 74 : lead.length <= 8 ? 58 : 44;
  // The glow: a lit tube on a dark top, a soft accent haze on a pale one.
  const core = heroIsDark ? blend(accent, "#FFFFFF", 0.7) : accent;
  return (
    // Owner, 2026-12-01: "make top oval as well". The name, what they do and
    // the details sit in an oval of their own, outlined like the content's.
    <View style={[styles.wrap, styles.oval, artistOvalOutline(accent)]}>
      <View style={styles.nameBlock} accessible accessibilityRole="header" accessibilityLabel={name}>
        <View style={styles.leadRow}>
          <Text
            style={[styles.lead, { fontSize: leadSize, lineHeight: Math.round(leadSize * 1.15), color: heroText }, pickedNameStyle && { fontFamily: pickedNameStyle.fontFamily }, shadow]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
          >
            {lead.toUpperCase()}
          </Text>
          {script ? null : tick}
        </View>
        {script ? (
          <View style={styles.scriptRow}>
            {heroIsDark ? (
              <GlowText style={[styles.script, { color: core }]} tube={core} glow={accent} strength={0.8} numberOfLines={1}>
                {script}
              </GlowText>
            ) : (
              <Text style={[styles.script, { color: core, textShadowColor: withAlpha(accent, 0.35), textShadowRadius: 10 }]} numberOfLines={1}>
                {script}
              </Text>
            )}
            {tick}
          </View>
        ) : null}
      </View>
      {kicker ? <Text style={[styles.kicker, { color: heroIsDark ? core : accent }]} numberOfLines={2}>{kicker}</Text> : null}
      <View style={styles.details}>{details}</View>

    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 36, paddingBottom: 26 },
  // As round as the content's oval, inset to line up with it; room top and
  // foot so the curves clear the name and the buttons.
  oval: { marginHorizontal: 10, marginTop: 8, marginBottom: 24, borderRadius: 190, paddingTop: 56, paddingBottom: 44, paddingHorizontal: 8 },
  nameBlock: { alignItems: "center", paddingHorizontal: 16 },
  leadRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, maxWidth: "100%" },
  lead: { fontFamily: "CormorantGaramond-Light", letterSpacing: 6, textAlign: "center", flexShrink: 1 },
  // Allura's loops reach past its letters and RN clips outside the text box:
  // a 1.5× line and room either side. Pulled up over the capitals' foot and
  // pushed right, like a signature across a sign.
  scriptRow: { flexDirection: "row", alignItems: "center", marginTop: -34, marginLeft: 70, maxWidth: "100%" },
  script: { fontFamily: "Allura-Regular", fontSize: 46, lineHeight: 70, paddingHorizontal: 16, flexShrink: 1 },
  kicker: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10.5, lineHeight: 15, letterSpacing: 4, textAlign: "center", marginTop: 6, paddingHorizontal: 20 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16, paddingHorizontal: 16 },
});
