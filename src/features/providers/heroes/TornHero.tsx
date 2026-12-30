// src/features/providers/heroes/TornHero.tsx
//
// The Torn Paper page style (pageStyles hero 'stickerTop', cards 'torn'),
// from the fifth of the Acuity booking-page templates the owner sent on
// 2026-12-01 ("LASHED by Amarah"). The top: "Hello, welcome to my booking
// page" in tiny caps, the whole name huge in a chunky Bricolage in the
// accent with a hard sticker shadow, on two lines when it's long (owner,
// 12-01: the first word as a sticker over the rest in plain caps looked
// disconnected), and their area on an outlined pill. Their logo sits small
// just right of the name (owner, 12-01: the "MEET YOUR [logo] LASH TECH" line
// under it was taken out). Below, each section sits on a band that
// takes turns between the page colour, near black and a tint of the accent
// (tornBand), its top edge torn like paper (TornEdge).

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { balancedLines } from "./ChromeText";
import { blend, isDarkColor } from "../../../constants/providerThemes";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { tr } from "../../../i18n";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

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

/** The logo beside the name. */
const LOGO_SIZE = 46;

/** The name's lines and the one size they share: one line when it fits big,
 *  else two balanced lines, sized so the longest fits beside the logo. */
export function tornNameLines(name: string, nameCase: NameCase | null = null): { lines: string[]; size: number } {
  const whole = letterName(name.trim().replace(/\s+/g, " "), "upper", nameCase);
  const lines = whole.length <= 8 ? [whole] : balancedLines(whole, 2);
  const longest = Math.max(1, ...lines.map(l => l.length));
  // About 330pt beside the logo, at roughly 0.66 of the size per letter.
  return { lines, size: Math.max(32, Math.min(86, Math.floor(330 / (longest * 0.66)))) };
}

export function TornHero({
  name,
  location,
  heroText,
  accent,
  renderLogo,
  details,
  tick,
  pickedNameStyle,
}: {
  name: string;
  location: string;
  heroText: string;
  accent: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Their Business Name Font for the big word, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const nameCase = useHeroNameCase();
  const { lines, size } = tornNameLines(name, nameCase);
  // The sticker's hard shadow in the top's own ink: dark on a pale top, white on a dark one.
  const sticker = heroText;
  const bigStyle: TextStyle = { fontSize: size, lineHeight: Math.round(size * 1.05), ...(pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null) };
  const place = location.trim();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.welcome, { color: heroText }]}>{tr("discover.page.welcomeToMyBookingPage").toUpperCase()}</Text>
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        {/* Each line twice: a copy in the top's ink set 4pt down and right,
            then the accent over it, like a sticker with a hard shadow. */}
        <View style={styles.stickerWrap}>
          {lines.map((text, i) => (
            <View key={i}>
              <NameText
                dropCap={i === 0}
                style={withScriptRoom([styles.big, styles.stickerBack, bigStyle, { color: sticker }])}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.45}
                accessible={false}
                importantForAccessibility="no"
              >
                {text}
              </NameText>
              <NameText dropCap={i === 0} style={withScriptRoom([styles.big, bigStyle, { color: accent }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} accessible={false}>
                {text}
              </NameText>
            </View>
          ))}
        </View>
        {tick}
        <View style={styles.logo}>{renderLogo(LOGO_SIZE)}</View>
      </View>
      {place ? (
        <View style={[styles.pill, { borderColor: accent }]}>
          <Text style={[styles.pillText, { color: accent }]} numberOfLines={1}>{place.toUpperCase()}</Text>
        </View>
      ) : null}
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
  pill: { marginTop: 12, borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  pillText: { fontFamily: "JosefinSans_600SemiBold", fontSize: 9.5, letterSpacing: 2.4 },
  // Small, just right of the name.
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, marginLeft: 8, flexShrink: 0 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
  // Just above the band's top, overlapping the band before it.
  edge: { position: "absolute", left: 0, right: 0, top: -13, height: 14 },
});
