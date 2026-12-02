// src/features/providers/heroes/MonogramHero.tsx
//
// The Monogram page style's hero (pageStyles hero 'monogram'), from the
// owner's reference on 2026-11-30: a hair stylist's booking page in black ink
// that opens on a calligraphic "AB" monogram over "HAIR UK". The provider
// types their own one to three letters in Branding → Name (owner, 2026-11-30),
// in capitals or lowercase as they like; until they do, the initials of their
// name make it, a capital then a lowercase script letter (2026-12-02). One letter is a tall thin
// capital. Two: the capital, and a script one crossing its right side. Three,
// like a classic monogram: the first and last as tall capitals, the middle in
// script crossing between them (placed by ./monogramLayout). The full name follows in
// spaced caps, then what they do and where, then the usual details.

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { monogramLayout } from "./monogramLayout";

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
 * The monogram when they haven't typed their own: their initials, the first
 * a capital and the script one lowercase ("Halo Lash" → H, l), a mix of
 * capital and lowercase (owner, 2026-12-02). Letters they type keep the case
 * they type them in.
 */
export function defaultMonogramLetters(name: string): string[] {
  return monogramInitials(name).map((letter, index) => (index === 0 ? letter : letter.toLowerCase()));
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
  pickedNameStyle = null,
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
  /** Their Business Name Font for the name line, on Custom's Monogram top once they pick one. */
  pickedNameStyle?: TextStyle | null;
}) {
  const layout = monogramLayout(letters ? Array.from(letters) : defaultMonogramLetters(name));
  const facts = [kicker, location.toUpperCase()].filter(Boolean).join("  ·  ");
  return (
    <View style={styles.wrap}>
      {layout.glyphs.length > 0 ? (
        // Decoration: the name is read out by the line under it.
        <View
          style={[styles.mark, { width: layout.width, height: layout.height }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {layout.glyphs.map((glyph, index) => (
            <Text
              // Position in the mark, not the letter: a monogram can repeat one ("AA").
              key={index}
              style={[
                styles.letter,
                {
                  left: glyph.left,
                  top: glyph.top,
                  width: glyph.width,
                  paddingLeft: glyph.paddingLeft,
                  fontFamily: glyph.fontFamily,
                  fontSize: glyph.fontSize,
                  lineHeight: glyph.lineHeight,
                  color: heroText,
                },
                shadow,
              ]}
            >
              {glyph.char}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        <Text style={[styles.name, pickedNameStyle, { color: heroText }, shadow]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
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
  // The letters' own boxes reach past the mark (room for loops and tails);
  // the mark itself is just the ink, so the name below sits close.
  mark: { marginTop: 18, marginBottom: 14, overflow: "visible" },
  letter: { position: "absolute", includeFontPadding: false, textAlign: "left" },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4, maxWidth: "100%" },
  name: { fontFamily: "TenorSans_400Regular", fontSize: 15, lineHeight: 22, letterSpacing: 6, textAlign: "center", flexShrink: 1 },
  facts: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10, lineHeight: 16, letterSpacing: 2.4, marginTop: 8, textAlign: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
});
