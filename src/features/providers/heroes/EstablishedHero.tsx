// src/features/providers/heroes/EstablishedHero.tsx
//
// The Established page style's hero (pageStyles hero 'estStrip'), from the
// fourth of the Acuity booking-page templates the owner sent on 2026-12-01
// ("lashes by luxe"). Up to three chosen photos stand in a strip on a dark
// band, their tops rounded and the middle one taller. Under it, "Hello,
// welcome to my booking page" in tiny spaced caps, then the first word of the
// name huge in a thin lowercase Bodoni between two small pills (what they do
// first, and their area), the rest of the name in a formal script, and a rule
// with a star in the middle.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import { HeroPhoto } from "../HeroPhoto";
import { artistNameParts } from "./ArtistHero";
import { withAlpha } from "../../../constants/providerThemes";
import { tr } from "../../../i18n";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** Each photo's size in the strip by how many there are: three set the middle one taller. */
function stripSizes(count: number): { flex: number; height: number }[] {
  if (count >= 3) return [{ flex: 1, height: 150 }, { flex: 1.25, height: 184 }, { flex: 1, height: 150 }];
  if (count === 2) return [{ flex: 1, height: 170 }, { flex: 1, height: 170 }];
  return count === 1 ? [{ flex: 1, height: 190 }] : [];
}

/** The two pills either side of the name: the first thing they do, and where they are. */
export function establishedPills(kicker: string, location: string): [string, string] {
  const first = kicker.split("·")[0]?.trim() ?? "";
  const place = location.trim();
  return [first.toUpperCase(), place.toUpperCase()];
}

export function EstablishedHero({
  name,
  kicker,
  location,
  heroText,
  heroIsDark,
  shadow,
  details,
  tick,
  photoUris,
  onOpenPhoto,
  pickedNameStyle,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  heroText: string;
  heroIsDark: boolean;
  /** The hero's text shadow over a dark photo, or null. */
  shadow: TextStyle | null;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Up to three of their chosen photos. */
  photoUris: readonly string[];
  /** Opens a photo full size. Left out in the preview. */
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their Business Name Font, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const nameCase = useHeroNameCase();
  const uris = photoUris.slice(0, 3);
  const sizes = stripSizes(uris.length);
  const { lead, script } = artistNameParts(name);
  const [left, right] = establishedPills(kicker, location);
  const leadSize = lead.length <= 5 ? 92 : lead.length <= 8 ? 70 : 52;
  // The strip's band: near black on a pale top, deeper still on a dark one.
  const band = heroIsDark ? "#000000" : "#141112";
  const pill = (text: string) =>
    text ? (
      <View style={[styles.pill, { borderColor: heroText }]}>
        <Text style={[styles.pillText, { color: heroText }]} numberOfLines={3}>{text}</Text>
      </View>
    ) : null;
  return (
    <View style={styles.wrap}>
      {uris.length > 0 ? (
        <View style={[styles.strip, { backgroundColor: band }]}>
          {uris.map((uri, index) => (
            <TouchableOpacity
              key={uri}
              activeOpacity={0.85}
              disabled={!onOpenPhoto}
              onPress={() => onOpenPhoto?.(index)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Photo ${index + 1} of ${uris.length}`}
              style={[styles.frame, sizes[index]]}
            >
              <HeroPhoto uri={uri} />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      <Text style={[styles.welcome, { color: heroText }, shadow]}>{tr("discover.page.welcomeToMyBookingPage").toUpperCase()}</Text>
      <View style={styles.titleRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        {pill(left)}
        <NameText
          style={withScriptRoom([styles.lead, { fontSize: leadSize, lineHeight: Math.round(leadSize * 1.12), color: heroText }, pickedNameStyle && { fontFamily: pickedNameStyle.fontFamily }, shadow])}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.45}
        >
          {letterName(lead, "lower", nameCase)}
        </NameText>
        {pill(right)}
      </View>
      {script ? (
        <View style={styles.scriptRow}>
          <Text style={withScriptRoom([styles.script, { color: heroText }, shadow])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {letterName(script, "lower", nameCase)}
          </Text>
          {tick}
        </View>
      ) : (
        <View style={styles.tickOnly}>{tick}</View>
      )}
      <View style={styles.rule} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.line, { backgroundColor: heroText }]} />
        <Text style={[styles.star, { color: heroText }]}>✦</Text>
        <View style={[styles.line, { backgroundColor: heroText }]} />
      </View>
      {kicker ? <Text style={[styles.kicker, { color: withAlpha(heroText, 0.85) }, shadow]} numberOfLines={2}>{kicker}</Text> : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", marginBottom: 26 },
  // Feet level, so the taller middle photo rises above the other two.
  strip: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingTop: 14, paddingHorizontal: 12 },
  frame: { borderTopLeftRadius: 14, borderTopRightRadius: 14, overflow: "hidden" },
  welcome: { fontFamily: "TenorSans_400Regular", fontSize: 9.5, lineHeight: 14, letterSpacing: 3.6, textAlign: "center", marginTop: 20, paddingHorizontal: 16 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 6, paddingHorizontal: 12 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, maxWidth: 92 },
  pillText: { fontFamily: "TenorSans_400Regular", fontSize: 9, letterSpacing: 1.6, textAlign: "center" },
  lead: { fontFamily: "BodoniModa-Regular", letterSpacing: -1, textAlign: "center", flexShrink: 1 },
  // Pinyon's loops reach past its letters and RN clips outside the text box:
  // a 1.5× line and room either side, pulled up under the name and pushed right.
  scriptRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: -28, marginLeft: 56, paddingHorizontal: 12 },
  script: { fontFamily: "PinyonScript_400Regular", fontSize: 44, lineHeight: 66, paddingHorizontal: 16, flexShrink: 1 },
  tickOnly: { alignItems: "center" },
  rule: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8, marginHorizontal: 26 },
  line: { flex: 1, height: 1.5 },
  star: { fontSize: 13 },
  kicker: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10, lineHeight: 15, letterSpacing: 3.6, textAlign: "center", marginTop: 14, paddingHorizontal: 20 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 14, paddingHorizontal: 16 },
});
