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
          {second ? <Text style={[styles.script, { color: heroText, fontSize: monogramScriptSize(second) }, shadow]}>{second}</Text> : null}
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

/** Room either side of a script letter for its loops and tails. */
const SCRIPT_ROOM = 40;

/** Room either side of a capital: Italiana's Q tail reaches about 28pt past
 *  its own width at the two-letter size, and a phone cuts off whatever a
 *  letter draws outside its text box. */
const CAPITAL_ROOM = 30;

/** The same for the three-letter capitals, which are a little smaller (a Q tail of about 23pt). */
const THREE_CAPITAL_ROOM = 26;

/** The two-letter script's full size. */
const SCRIPT_SIZE = 148;

/**
 * How far right each Pinyon Script capital draws, in ems, measured from the
 * font. Script capitals swing well past their own width (W draws to 1.47em
 * but steps on only 0.84em), so this, not the text's measured width, is what
 * has to fit.
 */
const PINYON_INK_RIGHT: Record<string, number> = {
  A: 1.03, B: 1.01, C: 0.84, D: 0.99, E: 0.74, F: 1.09, G: 0.73, H: 1.18, I: 0.99, J: 0.95, K: 1.27, L: 1.02, M: 1.24,
  N: 1.39, O: 0.73, P: 0.86, Q: 0.87, R: 0.91, S: 0.89, T: 1.13, U: 0.77, V: 0.89, W: 1.47, X: 1.14, Y: 0.91, Z: 0.87,
};

/** The widest the two-letter script may draw: from where it starts in the
 *  mark to just inside the edge of a 375pt-wide phone. */
const SCRIPT_MAX_INK = 176;

/**
 * The two-letter script letter's size: full size, or smaller for a letter
 * that swings far enough right to run off a narrow phone (K, M, N, W). An
 * accented letter is measured by its plain one; any other letter is taken
 * to be as wide as the widest.
 */
export function monogramScriptSize(letter: string): number {
  const plain = letter.normalize("NFD").charAt(0).toUpperCase();
  const ink = PINYON_INK_RIGHT[plain] ?? 1.47;
  return Math.min(SCRIPT_SIZE, Math.floor(SCRIPT_MAX_INK / ink));
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", marginTop: 4, marginBottom: 30, paddingHorizontal: 24 },
  // Two letters: the capital sits left of centre and the script crosses its
  // right side, so the pair reads as one mark.
  // paddingLeft: 42 less the capital's own side room.
  mark: { width: 262, height: 220, alignItems: "flex-start", paddingLeft: 42 - CAPITAL_ROOM },
  markSingle: { alignItems: "center", paddingLeft: 0 },
  // On a phone, RN clips whatever a letter draws outside its text box, and
  // these letters are huge: a capital's serifs and the script's loops and
  // tails reach past it (owner, 2026-12-01: "the letters are cut off"). So
  // each has a taller line and room either side, and is moved back by that
  // much (half the extra line, all of the side room) to stay where it was.
  capital: { fontFamily: "Italiana_400Regular", fontSize: 205, lineHeight: 264, marginTop: -20, paddingHorizontal: CAPITAL_ROOM, includeFontPadding: false },
  // A width of its own, wide enough for the widest letter's swing: left to
  // the mark, an absolute text box only gets the mark's width less its left,
  // about 90pt once the room is taken off, and the letter was cut off there.
  script: {
    position: "absolute", left: 130 - SCRIPT_ROOM, top: 42 - 20, width: SCRIPT_ROOM * 2 + SCRIPT_MAX_INK, paddingHorizontal: SCRIPT_ROOM,
    fontFamily: "PinyonScript_400Regular", fontSize: SCRIPT_SIZE, lineHeight: 228, includeFontPadding: false,
  },
  // Three letters: two capitals a little smaller so the pair fits the
  // screen, a gap between them, and the script centred across the gap.
  // The same room as the two-letter mark; the capitals' side room comes out
  // of the gap between them.
  markThree: { width: 310, height: 196, flexDirection: "row", justifyContent: "center", gap: 54 - 2 * THREE_CAPITAL_ROOM },
  capitalThree: { fontFamily: "Italiana_400Regular", fontSize: 170, lineHeight: 220, marginTop: -16, paddingHorizontal: THREE_CAPITAL_ROOM, includeFontPadding: false },
  scriptThree: { position: "absolute", left: -SCRIPT_ROOM, right: -SCRIPT_ROOM, top: 34 - 18, textAlign: "center", fontFamily: "PinyonScript_400Regular", fontSize: 128, lineHeight: 200, includeFontPadding: false },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4, maxWidth: "100%" },
  name: { fontFamily: "TenorSans_400Regular", fontSize: 15, lineHeight: 22, letterSpacing: 6, textAlign: "center", flexShrink: 1 },
  facts: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10, lineHeight: 16, letterSpacing: 2.4, marginTop: 8, textAlign: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
});
