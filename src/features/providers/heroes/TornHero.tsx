// src/features/providers/heroes/TornHero.tsx
//
// The Torn Paper page style (pageStyles hero 'stickerTop', cards 'torn'),
// from the fifth of the Acuity booking-page templates the owner sent on
// 2026-12-01 ("LASHED by Amarah"). The top: "Hello, welcome to my booking
// page" in tiny caps, the first word of the name huge in a chunky Bricolage
// in the accent with a hard sticker shadow, the rest in caps under it, their
// area on an outlined pill, then "MEET YOUR" and what they are ("LASH TECH")
// either side of the logo in a ring. Below, each section sits on a band that
// takes turns between the page colour, near black and a tint of the accent
// (tornBand), its top edge torn like paper (TornEdge).

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { artistNameParts } from "./ArtistHero";
import { blend, isDarkColor } from "../../../constants/providerThemes";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { tr } from "../../../i18n";

/** Which band each section sits on: 0 the page colour, 1 near black, 2 a tint of the accent. */
export const TORN_BANDS: Record<PageSectionKey, 0 | 1 | 2> = {
  about: 0,
  policies: 2,
  services: 1,
  policyPages: 0,
  reviews: 2,
  contact: 1,
  hours: 0,
  portfolio: 1,
  info: 2,
  specialities: 2,
  keyInfo: 0,
  faq: 1,
  aftercare: 2,
  custom: 0,
  disclaimer: 1,
};

/** A section's band colour. */
export function tornBand(accent: string, sheet: string, section: PageSectionKey): string {
  switch (TORN_BANDS[section]) {
    case 1:
      // Near black on a pale page; a deep tone of the accent on a dark one, so it still reads as a band.
      return isDarkColor(sheet) ? blend(accent, "#000000", 0.78) : "#141012";
    case 2:
      return blend(accent, sheet, 0.5);
    default:
      return sheet;
  }
}

/** The torn edge's points across a 100-wide box, the same every time. */
const TEAR_POINTS = (() => {
  const points: string[] = ["0,14"];
  let seed = 7;
  const next = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let x = 0; x <= 100; x += 2 + next() * 3) points.push(`${x.toFixed(1)},${(next() * 11).toFixed(1)}`);
  points.push("100,4", "100,14");
  return points.join(" ");
})();

/** A torn paper edge in the band's colour, drawn just above the top of the band. */
export function TornEdge({ colour }: { colour: string }) {
  return (
    <View style={styles.edge} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 100 14" preserveAspectRatio="none">
        <Polygon points={TEAR_POINTS} fill={colour} />
      </Svg>
    </View>
  );
}

/** What they are, from what they do first: "LASHES · BROWS" is a lash tech. */
export function tornRole(kicker: string): string {
  const first = (kicker.split("·")[0] ?? "").trim().toUpperCase();
  if (first.startsWith("LASH")) return "LASH TECH";
  if (first.startsWith("BROW")) return "BROW ARTIST";
  if (first.startsWith("NAIL")) return "NAIL TECH";
  if (first.startsWith("HAIR") || first.startsWith("BRAID") || first.startsWith("WIG")) return "STYLIST";
  if (first.startsWith("MAKE")) return "MUA";
  return "ARTIST";
}

export function TornHero({
  name,
  kicker,
  location,
  heroText,
  accent,
  renderLogo,
  details,
  tick,
  pickedNameStyle,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  heroText: string;
  accent: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Their Business Name Font for the big word, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const { lead, script: rest } = artistNameParts(name);
  const big = lead.toUpperCase();
  const bigSize = big.length <= 5 ? 86 : big.length <= 8 ? 62 : 44;
  // The sticker's hard shadow in the top's own ink: dark on a pale top, white on a dark one.
  const sticker = heroText;
  const bigStyle: TextStyle = { fontSize: bigSize, lineHeight: Math.round(bigSize * 1.1), ...(pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null) };
  const area = location.split(",")[0]?.trim() ?? "";
  return (
    <View style={styles.wrap}>
      <Text style={[styles.welcome, { color: heroText }]}>{tr("discover.page.welcomeToMyBookingPage").toUpperCase()}</Text>
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        {/* The word twice: a copy in the top's ink set 4pt down and right,
            then the accent over it, like a sticker with a hard shadow. */}
        <View style={styles.stickerWrap}>
          <Text
            style={[styles.big, styles.stickerBack, bigStyle, { color: sticker }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.45}
            accessible={false}
            importantForAccessibility="no"
          >
            {big}
          </Text>
          <Text style={[styles.big, bigStyle, { color: accent }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45}>
            {big}
          </Text>
        </View>
        {rest ? null : tick}
      </View>
      {rest ? (
        <View style={styles.restRow}>
          <Text style={[styles.rest, { color: heroText }]} numberOfLines={2}>{rest.toUpperCase()}</Text>
          {tick}
        </View>
      ) : null}
      {area ? (
        <View style={[styles.pill, { borderColor: accent }]}>
          <Text style={[styles.pillText, { color: accent }]} numberOfLines={1}>{area.toUpperCase()}</Text>
        </View>
      ) : null}
      {/* "MEET YOUR [logo] LASH TECH", as in the template; English like Planner's labels. */}
      <View style={styles.meet}>
        <Text style={[styles.meetWords, styles.meetLeft, { color: accent }]}>{"MEET\nYOUR"}</Text>
        <View style={[styles.ring, { borderColor: accent }]}>{renderLogo(84)}</View>
        <Text style={[styles.meetWords, { color: heroText }]}>{tornRole(kicker).replace(" ", "\n")}</Text>
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", paddingTop: 10, marginBottom: 26, paddingHorizontal: 16 },
  welcome: { fontFamily: "JosefinSans_600SemiBold", fontSize: 9, lineHeight: 13, letterSpacing: 3.4, textAlign: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 8, maxWidth: "100%" },
  // A hard offset shadow with no blur, like a sticker on the page.
  stickerWrap: { flexShrink: 1 },
  big: { fontFamily: "BricolageGrotesque-ExtraBold", letterSpacing: -1, textAlign: "center", paddingRight: 6 },
  stickerBack: { position: "absolute", left: 4, top: 4, right: -4 },
  restRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 4 },
  rest: { fontFamily: "BricolageGrotesque-ExtraBold", fontSize: 22, lineHeight: 28, letterSpacing: 1, textAlign: "center" },
  pill: { marginTop: 12, borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  pillText: { fontFamily: "JosefinSans_600SemiBold", fontSize: 9.5, letterSpacing: 2.4 },
  meet: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 22 },
  meetWords: { fontFamily: "BricolageGrotesque-ExtraBold", fontSize: 19, lineHeight: 21, width: 96 },
  meetLeft: { textAlign: "right" },
  ring: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
  // Just above the band's top, overlapping the band before it.
  edge: { position: "absolute", left: 0, right: 0, top: -13, height: 14 },
});
