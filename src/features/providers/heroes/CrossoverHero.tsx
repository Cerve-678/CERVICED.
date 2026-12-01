// src/features/providers/heroes/CrossoverHero.tsx
//
// The Crossover page style, from the bbukkstheebrand booking page the owner
// sent on 2026-12-01. Every title is two words that crash into each other:
// heavy capitals in the page's ink with a handwritten word in the accent
// written through them ("BOOKING" crossed by "Policies"), glowing softly on
// a dark page (heading 'crossCaps', CrossoverTitle). The top (hero
// 'crossoverTop') has "THANK YOU FOR CHOOSING" over the whole name in a big
// serif in the accent, what they do and their area in spaced caps, and up
// to two chosen photos as overlapping circles on the right.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import { accentOnSheet, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { tr } from "../../../i18n";

/** Each section's two words: the capitals, then the handwritten word through them. */
export const CROSSOVER_WORDS: Record<PageSectionKey, [string, string]> = {
  about: ["THE ARTIST", "Meet"],
  policies: ["BOOKING", "Policies"],
  services: ["THE", "Menu"],
  reviews: ["KIND", "Words"],
  hours: ["BUSINESS", "Hours"],
  contact: ["CONTACT", "Me"],
  info: ["GOOD TO", "Know"],
  portfolio: ["MY", "Work"],
  specialities: ["WHAT I", "Love"],
  policyPages: ["THE FULL", "Policy"],
  keyInfo: ["KEY", "Info"],
  faq: ["YOUR", "Questions"],
  aftercare: ["AFTER YOUR", "Appointment"],
  custom: ["MORE", "Info"],
  disclaimer: ["PLEASE", "Note"],
};

/** A Custom section's own name as the two words: all but the last word in
 *  capitals, the last one handwritten; a one-word name is handwritten alone. */
export function crossoverWords(section: PageSectionKey, custom: string | null): [string, string] {
  if (!custom) return CROSSOVER_WORDS[section];
  const words = custom.trim().split(/\s+/);
  if (words.length < 2) return ["", words[0] ?? ""];
  const last = words[words.length - 1]!;
  return [words.slice(0, -1).join(" ").toUpperCase(), last.charAt(0).toUpperCase() + last.slice(1)];
}

/** The handwritten word's soft glow, on a dark page only. */
function scriptGlow(accent: string, dark: boolean): TextStyle | null {
  return dark ? { textShadowColor: withAlpha(accent, 0.85), textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } } : null;
}

/**
 * Crossover's title: heavy capitals with the handwritten word written through
 * them. About's word comes first, above and to the left ("Meet" over THE
 * ARTIST, as on bbukks); every other one comes after, crossing the caps' foot
 * and pushed right. `capsBackground` paints the page colour behind the caps
 * so a box's top line breaks round them.
 */
export function CrossoverTitle({
  section,
  custom,
  ink,
  accent,
  sheet,
  size = 21,
  capsBackground,
  label,
}: {
  section: PageSectionKey;
  custom: string | null;
  ink: string;
  accent: string;
  /** The page's colour: the script's accent is moved until it reads on it. */
  sheet: string;
  size?: number;
  capsBackground?: string;
  /** What screen readers hear: the section's plain title ("Policies"), not the two words. */
  label?: string;
}) {
  const [caps, script] = crossoverWords(section, custom);
  const dark = isDarkColor(sheet);
  const scriptColour = accentOnSheet(accent, sheet, 3);
  const scriptSize = Math.round(size * 2.5);
  const scriptFirst = section === "about" && !custom;
  const scriptText = script ? (
    <Text
      style={[
        styles.script,
        { color: scriptColour, fontSize: scriptSize, lineHeight: Math.round(scriptSize * 1.5) },
        scriptFirst ? { marginBottom: -Math.round(scriptSize * 0.72), marginRight: size * 3 } : { marginTop: caps ? -Math.round(scriptSize * 0.72) : 0, marginLeft: caps ? size * 2.2 : 0 },
        scriptGlow(scriptColour, dark),
      ]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
    >
      {script}
    </Text>
  ) : null;
  const capsText = caps ? (
    <Text
      style={[styles.caps, { color: ink, fontSize: size, lineHeight: Math.round(size * 1.18) }, capsBackground ? { backgroundColor: capsBackground, paddingHorizontal: 5 } : null]}
      numberOfLines={2}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
    >
      {caps}
    </Text>
  ) : null;
  return (
    <View style={styles.title} accessible accessibilityRole="header" accessibilityLabel={label ?? [caps, script].filter(Boolean).join(" ")}>
      {scriptFirst ? scriptText : capsText}
      {scriptFirst ? capsText : scriptText}
    </View>
  );
}

export function CrossoverHero({
  name,
  phrase,
  location,
  accent,
  groundColour,
  heroText,
  photoUris,
  onOpenPhoto,
  pickedNameStyle,
  renderLogo,
  tick,
  details,
}: {
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  accent: string;
  /** The colour behind the top, so the name's accent is moved until it reads on it. */
  groundColour: string;
  heroText: string;
  /** Up to two of their chosen photos, drawn as overlapping circles. */
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  pickedNameStyle: TextStyle | null;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const uris = photoUris.slice(0, 2);
  // The name in the accent where it reads clearly on the top; where it
  // doesn't (a top in a shade of the accent), the top's own ink.
  const nameColour = contrastRatio(accent, groundColour) >= 3 ? accent : heroText;
  const area = location.split(",")[0]?.trim() ?? "";
  const nameSize = name.length <= 10 ? 48 : name.length <= 18 ? 38 : 30;
  const circle = (index: number) => {
    const uri = uris[index];
    return (
      <TouchableOpacity
        key={uri ?? `circle-${index}`}
        activeOpacity={0.9}
        disabled={!uri || !onOpenPhoto}
        onPress={() => onOpenPhoto?.(index)}
        accessibilityRole={uri && onOpenPhoto ? "imagebutton" : undefined}
        accessibilityLabel={uri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={[styles.circle, index === 0 ? styles.circleOne : styles.circleTwo, { borderColor: groundColour, backgroundColor: withAlpha(nameColour, 0.25) }]}
      >
        {uri ? <HeroPhoto uri={uri} /> : null}
      </TouchableOpacity>
    );
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <View style={styles.left}>
          <Text style={[styles.kicker, { color: heroText }]}>{tr("discover.page.thankYouForChoosing").toUpperCase()}</Text>
          <Text
            style={[styles.name, { color: nameColour, fontSize: nameSize, lineHeight: Math.round(nameSize * 1.02) }, pickedNameStyle && { fontFamily: pickedNameStyle.fontFamily }]}
            numberOfLines={3}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            accessibilityRole="header"
            accessibilityLabel={name}
          >
            {name.toUpperCase()}
          </Text>
          {phrase ? <Text style={[styles.what, { color: nameColour }]} numberOfLines={2}>{phrase.toUpperCase()}</Text> : null}
          {area ? (
            <View style={styles.pin}>
              <Ionicons name="location-sharp" size={11} color={heroText} />
              <Text style={[styles.pinText, { color: heroText }]} numberOfLines={1}>{area.toUpperCase()}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.circles}>
          {uris.length > 0 ? uris.map((_, index) => circle(index)) : <View style={styles.logoOnly}>{renderLogo(112)}</View>}
        </View>
      </View>
      <View style={styles.foot}>
        {uris.length > 0 ? <View style={styles.tickRow}>{renderLogo(40)}{tick}</View> : tick}
        {details}
      </View>
    </View>
  );
}

const CIRCLE = 124;

const styles = StyleSheet.create({
  title: { alignItems: "center", alignSelf: "center", marginBottom: 16, maxWidth: "100%" },
  caps: { fontFamily: "Montserrat-ExtraBold", letterSpacing: -0.2, textAlign: "center" },
  // The script's loops reach past its letters and RN clips outside the text
  // box (and iOS clips a text shadow at it): a 1.5x line and room either side.
  script: { fontFamily: "MrsSaintDelafield-Regular", paddingHorizontal: 18, textAlign: "center" },
  wrap: { width: "100%", paddingHorizontal: 18, paddingBottom: 22 },
  top: { flexDirection: "row", minHeight: 250 },
  left: { flex: 1, paddingTop: 8, paddingRight: 6, zIndex: 1 },
  kicker: { fontFamily: "Montserrat-ExtraBold", fontSize: 8, lineHeight: 12, letterSpacing: 2.6 },
  name: { fontFamily: "DMSerifDisplay-Regular", marginTop: 18, letterSpacing: -0.4 },
  what: { fontFamily: "Montserrat-Medium", fontSize: 9, lineHeight: 13, letterSpacing: 3, marginTop: 8 },
  pin: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 20 },
  pinText: { fontFamily: "Montserrat-ExtraBold", fontSize: 8, letterSpacing: 2.2, flexShrink: 1 },
  circles: { width: CIRCLE + 40, height: CIRCLE * 1.8 },
  circle: { position: "absolute", width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, borderWidth: 3, overflow: "hidden" },
  circleOne: { top: 0, left: 0 },
  circleTwo: { top: CIRCLE * 0.78, left: 40 },
  logoOnly: { flex: 1, alignItems: "center", justifyContent: "center" },
  foot: { alignItems: "center", marginTop: 10, gap: 8 },
  tickRow: { flexDirection: "row", alignItems: "center", gap: 6 },
});
