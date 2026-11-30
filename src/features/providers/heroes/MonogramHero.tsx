// src/features/providers/heroes/MonogramHero.tsx
//
// The Monogram page style's hero (pageStyles hero 'monogram'), from the
// owner's reference on 2026-11-30: a hair stylist's booking page in black ink
// that opens on a calligraphic "AB" monogram over "HAIR UK". The provider
// types their own one to three letters in Branding → Name (owner, 2026-11-30);
// until they do, the initials of their name make it. One letter is a tall thin
// capital. Two: the capital, and a script one crossing its right side. Three,
// like a classic monogram: the first and last as tall capitals, the middle in
// script crossing between them. The full name follows in
// spaced caps, then what they do and where, then the usual details.

import React from "react";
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
  letters,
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
  /** The letters they typed for their monogram; empty takes their initials. */
  letters?: string | undefined;
}) {
  const [first, second, third] = letters ? Array.from(letters) : monogramInitials(name);
  const facts = [kicker, location.toUpperCase()].filter(Boolean).join("  ·  ");
  return (
    <View style={styles.wrap}>
      {first && second && third ? (
        // Decoration: the name is read out by the line under it.
        <View style={styles.markThree} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={[styles.capitalThree, { color: heroText }, shadow]}>{first}</Text>
          <Text style={[styles.capitalThree, { color: heroText }, shadow]}>{third}</Text>
          <Text style={[styles.scriptThree, { color: heroText }, shadow]}>{second}</Text>
        </View>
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
  mark: { width: 262, height: 220, alignItems: "flex-start", paddingLeft: 42 },
  markSingle: { alignItems: "center", paddingLeft: 0 },
  // Italiana's capitals sit low in their line; the taller line keeps the
  // serifs of a tall capital from being cropped.
  capital: { fontFamily: "Italiana_400Regular", fontSize: 205, lineHeight: 224, includeFontPadding: false },
  script: { position: "absolute", left: 130, top: 42, fontFamily: "PinyonScript_400Regular", fontSize: 148, lineHeight: 188, includeFontPadding: false },
  // Three letters: two capitals a little smaller so the pair fits the
  // screen, a gap between them, and the script centred across the gap.
  markThree: { width: 310, height: 196, flexDirection: "row", justifyContent: "center", gap: 54 },
  capitalThree: { fontFamily: "Italiana_400Regular", fontSize: 170, lineHeight: 188, includeFontPadding: false },
  scriptThree: { position: "absolute", left: 0, right: 0, top: 34, textAlign: "center", fontFamily: "PinyonScript_400Regular", fontSize: 128, lineHeight: 164, includeFontPadding: false },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4, maxWidth: "100%" },
  name: { fontFamily: "TenorSans_400Regular", fontSize: 15, lineHeight: 22, letterSpacing: 6, textAlign: "center", flexShrink: 1 },
  facts: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10, lineHeight: 16, letterSpacing: 2.4, marginTop: 8, textAlign: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
});
