// src/features/providers/heroes/GlamHero.tsx
//
// The Glam page style (pageStyles hero 'glamTop', heading 'glamCaps',
// policies 'glamBoxes', serviceLayout 'glamRows'), from the Style & Grace
// Acuity site (chanelcreatives) the owner sent on 2026-12-09 (mockup
// .claude/handoffs/acuity-round2/AcuityRound2.html, "Glam"). Black, their
// colour and silver on one plain page: the name in Lobster in their colour,
// the hours and the ways in on glowing panels of their colour, a silver bar
// for the area, the policies in square boxes outlined in the ink (as the
// services are), a big bold script line and their Instagram on a silver
// pill, then a band of their colour over the services.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { accentOnSheet, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { tr } from "../../../i18n";

/** The brushed silver of the bars and the Instagram pill, left to right. */
export const GLAM_SILVER = ["#9FA2A8", "#F4F5F7", "#B9BCC2", "#F7F8FA", "#A3A6AC"] as const;
/** The ink that reads on the silver. */
export const GLAM_SILVER_INK = "#2A2A2E";


/** The pink of the Style & Grace page. */
export const GLAM_PINK = "#F1A7D3";

/** How much colour a hex has, 0 (grey) to 1 (fully saturated). */
function saturation(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const light = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * light - 1));
}

/** The colour of Glam's panels, capsules and bands: theirs, or the pink of
 *  the page it's after when theirs is a black, grey or white, or barely
 *  shows on the page. Glam is black, a colour and silver; the Black set's
 *  accent left every panel a dull grey. */
export function glamColour(accent: string, page: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(accent) || !/^#[0-9a-f]{6}$/i.test(page)) return accent;
  return saturation(accent) >= 0.18 && contrastRatio(accent, page) >= 1.8 ? accent : GLAM_PINK;
}

/** Their colour where it's drawn on the page as a line or a word. */
export function glamLine(accent: string, page: string): string {
  return accentOnSheet(glamColour(accent, page), page, 3);
}

/** The ink that reads on a panel of their colour, and what sits on it. */
export function glamPanelInk(accent: string): { text: string; pill: string; pillText: string } {
  const dark = isDarkColor(accent);
  return dark
    ? { text: "#FFFFFF", pill: "#FFFFFF", pillText: "#141214" }
    : { text: "#141214", pill: "#141214", pillText: "#F2EEF1" };
}

/** "Lash. Brow. Tag me." from what they do ("LASHES · BROWS"), the first two
 *  as single words; just "Tag me." when that's not a word or two. */
export function glamSlayLine(kicker: string): string {
  const one = (word: string) => {
    const w = word.trim().toLowerCase();
    const single = /shes$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w;
    return single.charAt(0).toUpperCase() + single.slice(1);
  };
  const what = kicker.split("·").map(part => part.trim()).filter(part => part && !/\s/.test(part)).slice(0, 2);
  return [...what.map(word => `${one(word)}.`), tr("discover.page.glamTagMe")].join(" ");
}

/** Glam's name and its "Tag me." line share Lobster. */
export const GLAM_NAME_FONT = "Lobster_400Regular";

export function GlamHero({
  name,
  accent,
  groundColour,
  details,
}: {
  name: string;
  accent: string;
  /** What the top is drawn on: the page's own colour. */
  groundColour: string;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  return (
    <View style={styles.wrap}>
      {/* Lettered exactly as "Tag me." is: Lobster in its colour, plain, no
          silver (owner, 2026-12-10: "glam business name should be the same as
          tag me font", then "same colour and all no metalics"). As they wrote
          it: Lobster in capitals reads badly. */}
      <Text
        accessibilityRole="header"
        style={[styles.name, { color: glamLine(accent, groundColour) }]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
      >
        {letterName(name, "asWritten", nameCase)}
      </Text>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** Glam's section titles: plain geometric capitals, centred. The services'
 *  is a band of their colour the width of the page. */
export function GlamTitle({ title, words, ink, accent, band }: {
  /** The plain title, which screen readers hear. */
  title: string;
  /** What's written, when it isn't the title ("Please read my policies"). */
  words?: string | undefined;
  ink: string;
  accent: string;
  band?: boolean;
}) {
  if (band) {
    return (
      <View accessible accessibilityRole="header" accessibilityLabel={title} style={[styles.band, { backgroundColor: accent }]}>
        <Text style={[styles.bandText, { color: glamPanelInk(accent).text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {tr("discover.page.glamChooseService").toUpperCase()}
        </Text>
      </View>
    );
  }
  return (
    <Text accessibilityRole="header" accessibilityLabel={title} style={[styles.title, { color: ink }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
      {(words ?? title).toUpperCase()}
    </Text>
  );
}

/** A glowing panel of their colour, ringed in a softer band of it. */
export function GlamPanel({ accent, children }: { accent: string; children: React.ReactNode }) {
  return (
    <View style={[styles.panelRing, { backgroundColor: withAlpha(accent, 0.5), shadowColor: accent }]}>
      <View style={[styles.panel, { backgroundColor: accent }]}>{children}</View>
    </View>
  );
}

/** A bar of brushed silver the width of the page, with a line of capitals on it. */
export function GlamSilverBar({ text }: { text: string }) {
  return (
    <LinearGradient colors={GLAM_SILVER} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.silverBar}>
      <Text style={styles.silverText} numberOfLines={2}>{text.toUpperCase()}</Text>
    </LinearGradient>
  );
}

/** The big bold script line and their Instagram on a silver pill, before the services. */
export function GlamSlay({ kicker, instagram, ink, accent, page }: { kicker: string; instagram: string; ink: string; accent: string; page: string }) {
  return (
    <View style={styles.slay}>
      <Text style={[styles.slayText, { color: glamLine(accent, page) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {glamSlayLine(kicker)}
      </Text>
      {instagram ? (
        <View style={styles.ig} accessible accessibilityLabel={`Instagram @${instagram}`}>
          <Ionicons name="logo-instagram" size={20} color={ink} />
          <LinearGradient colors={GLAM_SILVER} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.igPill}>
            <Text style={styles.igText} numberOfLines={1}>{`@${instagram}`.toUpperCase()}</Text>
          </LinearGradient>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingHorizontal: 16, paddingTop: 34, paddingBottom: 8, alignItems: "center" },
  name: { alignSelf: "stretch", fontFamily: GLAM_NAME_FONT, fontSize: 48, lineHeight: 64, paddingHorizontal: 10, textAlign: "center" },
  details: { marginTop: 14, alignItems: "center" },
  title: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 20, lineHeight: 26, letterSpacing: 0.6, textAlign: "center", marginBottom: 8 },
  band: { marginHorizontal: -20, paddingVertical: 12, paddingHorizontal: 20, marginBottom: 14, alignItems: "center" },
  bandText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 14, letterSpacing: 1, textAlign: "center" },
  panelRing: { borderRadius: 18, padding: 2, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  panel: { borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14 },
  silverBar: { marginHorizontal: -20, paddingVertical: 7, paddingHorizontal: 20, alignItems: "center" },
  silverText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 15, letterSpacing: 1.2, textAlign: "center", color: GLAM_SILVER_INK },
  slay: { alignItems: "center", marginTop: 4, marginBottom: 22 },
  slayText: { fontFamily: GLAM_NAME_FONT, fontSize: 46, lineHeight: 62, paddingHorizontal: 10, textAlign: "center", transform: [{ rotate: "-4deg" }] },
  ig: { alignItems: "center", gap: 6, marginTop: 8 },
  igPill: { borderRadius: 999, paddingVertical: 3, paddingHorizontal: 40 },
  igText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11, letterSpacing: 0.8, color: GLAM_SILVER_INK },
});
