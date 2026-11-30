// src/features/providers/heroes/MonogramHero.tsx
//
// The Monogram page style's hero (pageStyles hero 'monogram'), from the
// owner's reference on 2026-11-30: a hair stylist's booking page in black ink
// that opens on a calligraphic "AB" monogram over "HAIR UK". That monogram is
// the stylist's own logo, so a provider with a logo gets it here, big
// (owner, 2026-11-30). Without one, their initials make the monogram: the
// first as a tall thin capital, the second in a script crossing its right
// side. The full name follows in spaced caps, then what they do and where,
// then the usual details.

import React from "react";

/** The logo's size on Monogram's top: as wide as the drawn monogram and then some. */
export const MONOGRAM_LOGO_SIZE = 230;
import { StyleSheet, Text, View, type TextStyle } from "react-native";

/** Words that never give the monogram a letter. */
const SKIP = new Set(["&", "and", "the", "by", "of", "+"]);

/**
 * The monogram's letters: the first letter of the first two words that count
 * ("Halo Lash & Brow" → ["H", "L"]), or one letter for a one-word name.
 * Letters only, so a name that opens with a number or a symbol still gets a
 * monogram from its first word with a letter in it.
 */
export function monogramInitials(name: string): string[] {
  const letters: string[] = [];
  for (const word of name.trim().split(/\s+/)) {
    if (SKIP.has(word.toLowerCase())) continue;
    const letter = word.match(/\p{L}/u)?.[0];
    if (!letter) continue;
    letters.push(letter.toUpperCase());
    if (letters.length === 2) break;
  }
  return letters;
}

/**
 * The name the About is signed with: the first word of their name that
 * isn't a filler ("The Lash Room" → "Lash"), without trailing punctuation.
 * Empty when there's nothing to sign with.
 */
export function signOffName(name: string): string {
  for (const word of name.trim().split(/\s+/)) {
    if (SKIP.has(word.toLowerCase())) continue;
    const clean = word.replace(/[^\p{L}\p{N}'’-]+$/u, "");
    if (/\p{L}/u.test(clean)) return clean;
  }
  return "";
}

export function MonogramHero({
  name,
  kicker,
  location,
  heroText,
  heroSub,
  shadow,
  details,
  tick,
  logo,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  heroText: string;
  heroSub: string;
  /** The hero's text shadow over a dark photo, or null. */
  shadow: TextStyle | null;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Their logo at MONOGRAM_LOGO_SIZE, in place of the drawn monogram; null without one. */
  logo: React.ReactNode;
}) {
  const [first, second] = monogramInitials(name);
  const facts = [kicker, location.toUpperCase()].filter(Boolean).join("  ·  ");
  return (
    <View style={styles.wrap}>
      {logo ? (
        <View style={styles.logo}>{logo}</View>
      ) : first ? (
        // Decoration: the name is read out by the line under it.
        <View style={[styles.mark, !second && styles.markSingle]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={[styles.capital, { color: heroText }, shadow]}>{first}</Text>
          {second ? <Text style={[styles.script, { color: heroText }, shadow]}>{second}</Text> : null}
        </View>
      ) : null}
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        <Text style={[styles.name, { color: heroText }, shadow]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
          {name.toUpperCase()}
        </Text>
        {tick}
      </View>
      {facts ? <Text style={[styles.facts, { color: heroSub }, shadow]} numberOfLines={2}>{facts}</Text> : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", marginTop: 4, marginBottom: 30, paddingHorizontal: 24 },
  // Two letters: the capital sits left of centre and the script crosses its
  // right side, so the pair reads as one mark.
  mark: { width: 210, height: 176, alignItems: "flex-start", paddingLeft: 34 },
  // HeroLogo keeps 20pt under itself; the name sits closer to a big logo.
  logo: { marginBottom: -6 },
  markSingle: { alignItems: "center", paddingLeft: 0 },
  // Italiana's capitals sit low in their line; the taller line keeps the
  // serifs of a tall capital from being cropped.
  capital: { fontFamily: "Italiana_400Regular", fontSize: 164, lineHeight: 180, includeFontPadding: false },
  script: { position: "absolute", left: 104, top: 34, fontFamily: "PinyonScript_400Regular", fontSize: 118, lineHeight: 150, includeFontPadding: false },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4, maxWidth: "100%" },
  name: { fontFamily: "TenorSans_400Regular", fontSize: 15, lineHeight: 22, letterSpacing: 6, textAlign: "center", flexShrink: 1 },
  facts: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10, lineHeight: 16, letterSpacing: 2.4, marginTop: 8, textAlign: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
});
