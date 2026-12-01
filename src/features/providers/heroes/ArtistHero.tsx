// src/features/providers/heroes/ArtistHero.tsx
//
// The Artist page style's hero (pageStyles hero 'artistSpotlight'), from the
// first of the Acuity booking-page templates the owner sent on 2026-12-01
// ("LASHED by Medea"). One chosen photo runs the full width of the top and
// fades into the page. Over its foot sits the first word of the name in thin,
// widely spaced Cormorant capitals, with the rest of the name glowing in an
// Allura script across it. Then what they do in spaced accent caps, the usual
// details, and an arch outlined in the accent that holds "Meet your artist",
// the logo in a lit ring and their About.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { HeroPhoto } from "../HeroPhoto";
import { GlowText } from "./NeonHero";
import { blend, withAlpha } from "../../../constants/providerThemes";
import { tr } from "../../../i18n";

/** The name split for the top: the first word in capitals, the rest in script ("" for a one-word name). */
export function artistNameParts(name: string): { lead: string; script: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { lead: words[0] ?? "", script: words.slice(1).join(" ") };
}

export function ArtistHero({
  name,
  kicker,
  heroText,
  heroSub,
  heroColour,
  heroIsDark,
  accent,
  shadow,
  renderLogo,
  about,
  details,
  tick,
  photo,
  onOpenPhoto,
  pickedNameStyle,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  heroText: string;
  heroSub: string;
  /** The colour behind the top, which the photo fades into. */
  heroColour: string;
  heroIsDark: boolean;
  accent: string;
  /** The hero's text shadow over a dark photo, or null. */
  shadow: TextStyle | null;
  renderLogo: (size: number) => React.ReactNode;
  /** Their About: Artist carries it in the arch. */
  about: React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** The chosen photo, if there is one. */
  photo?: string | undefined;
  /** Opens the photo full size. Left out in the preview. */
  onOpenPhoto?: (() => void) | undefined;
  /** Their Business Name Font for the capitals, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const { lead, script } = artistNameParts(name);
  const leadSize = lead.length <= 5 ? 74 : lead.length <= 8 ? 58 : 44;
  // The glow: a lit tube on a dark top, a soft accent haze on a pale one.
  const core = heroIsDark ? blend(accent, "#FFFFFF", 0.7) : accent;
  const ring = { shadowColor: accent, shadowOpacity: heroIsDark ? 0.8 : 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } };
  return (
    // The top sits on one solid colour, the one the photo fades into, so the
    // fade never meets a different shade of the backdrop gradient behind it.
    <View style={[styles.wrap, { backgroundColor: heroColour }]}>
      <TouchableOpacity
        style={[styles.photo, { backgroundColor: blend(accent, "#000000", 0.35) }]}
        disabled={!photo || !onOpenPhoto}
        onPress={onOpenPhoto}
        accessibilityRole={photo && onOpenPhoto ? "imagebutton" : undefined}
        accessibilityLabel={photo ? tr("discover.page.featuredWork", { name }) : undefined}
        activeOpacity={0.95}
      >
        {photo ? <HeroPhoto uri={photo} /> : null}
        <LinearGradient colors={["rgba(0,0,0,0.3)", "rgba(0,0,0,0)"]} style={styles.shadeTop} pointerEvents="none" />
        <LinearGradient colors={[withAlpha(heroColour, 0), heroColour]} style={styles.fade} pointerEvents="none" />
      </TouchableOpacity>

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

      <View style={[styles.arch, { borderColor: withAlpha(accent, 0.5), backgroundColor: withAlpha(heroText, heroIsDark ? 0.03 : 0.0) }]}>
        <Text style={[styles.meet, { color: heroText }]}>{tr("discover.page.meetYourArtist")}</Text>
        <View style={styles.me}>
          <View style={[styles.ring, { borderColor: accent }, ring]}>{renderLogo(92)}</View>
          <View style={styles.about}>{about}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingBottom: 26 },
  photo: { height: 380, overflow: "hidden" },
  shadeTop: { position: "absolute", top: 0, left: 0, right: 0, height: 150 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 210 },
  // Lifted over the foot of the photo, where it has faded into the page.
  nameBlock: { marginTop: -118, alignItems: "center", paddingHorizontal: 16 },
  leadRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, maxWidth: "100%" },
  lead: { fontFamily: "CormorantGaramond-Light", letterSpacing: 6, textAlign: "center", flexShrink: 1 },
  // Allura's loops reach past its letters and RN clips outside the text box:
  // a 1.5× line and room either side. Pulled up over the capitals' foot and
  // pushed right, like a signature across a sign.
  scriptRow: { flexDirection: "row", alignItems: "center", marginTop: -34, marginLeft: 70, maxWidth: "100%" },
  script: { fontFamily: "Allura-Regular", fontSize: 46, lineHeight: 70, paddingHorizontal: 16, flexShrink: 1 },
  kicker: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10.5, lineHeight: 15, letterSpacing: 4, textAlign: "center", marginTop: 6, paddingHorizontal: 20 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16, paddingHorizontal: 16 },
  arch: {
    marginTop: 26,
    marginHorizontal: 14,
    paddingTop: 38,
    paddingHorizontal: 18,
    paddingBottom: 8,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: 170,
    borderTopRightRadius: 170,
    alignItems: "center",
  },
  meet: { fontFamily: "Allura-Regular", fontSize: 40, lineHeight: 60, paddingHorizontal: 16, textAlign: "center" },
  me: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 6, alignSelf: "stretch" },
  ring: { width: 104, height: 104, borderRadius: 52, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  about: { flex: 1, minWidth: 0 },
});
