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

import React, { useState } from "react";
import { StyleSheet, Text, View, type LayoutChangeEvent, type TextStyle, type ViewStyle } from "react-native";
import { monogramLayout, type MonogramLayout } from "./monogramLayout";
import { backdropName, MeltingPhoto } from "./BackdropHero";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";
import { pickedFace } from "./pickedFace";
import { NameText } from "./NameText";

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
  const nameCase = useHeroNameCase();
  const layout = monogramLayout(letters ? Array.from(letters) : defaultMonogramLetters(name));
  const facts = [kicker, location.toUpperCase()].filter(Boolean).join("  ·  ");
  return (
    <View style={styles.wrap}>
      <MonogramMark layout={layout} colour={heroText} shadow={shadow} />
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        <NameText style={withScriptRoom([styles.name, pickedNameStyle, { color: heroText }, shadow])} numberOfLines={nameLines(name, 2)} adjustsFontSizeToFit minimumFontScale={0.6}>
          {letterName(name, "upper", nameCase)}
        </NameText>
        {tick}
      </View>
      {facts ? <Text style={[styles.facts, { color: heroSub }, shadow]} numberOfLines={2}>{facts}</Text> : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** The monogram itself: the letters placed by ./monogramLayout. Decoration:
 *  the name is read out by the line under it. */
function MonogramMark({ layout, colour, shadow, style }: { layout: MonogramLayout; colour: string; shadow: TextStyle | null; style?: ViewStyle | undefined }) {
  if (layout.glyphs.length === 0) return null;
  return (
    <View
      style={[styles.mark, { width: layout.width, height: layout.height }, style]}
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
              color: colour,
            },
            shadow,
          ]}
        >
          {glyph.char}
        </Text>
      ))}
    </View>
  );
}

/** How much of the mark's height sits over the foot of the photo, where it
 *  has already melted into the page. */
const MARK_OVER_PHOTO = 0.4;

/**
 * Monogram Rows' top (hero 'monogramBackdrop'), owner 2026-12-04 ("C" of the
 * four tops): Backdrop's photo melting into a plain page, the monogram set
 * where it fades, then the name in spaced caps and what they do and where,
 * as on Monogram. Without a photo it's Monogram's own top on the plain page.
 */
export function MonogramBackdropHero({
  pickedFont = null,
  name,
  kicker,
  location,
  groundColour,
  heroText,
  heroSub,
  photoUri,
  onOpenPhoto,
  details,
  tick,
  letters,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  kicker: string;
  location: string;
  /** The page's colour, which the photo melts into. */
  groundColour: string;
  heroText: string;
  heroSub: string;
  /** Their one chosen photo. */
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  details: React.ReactNode;
  tick: React.ReactNode;
  letters?: string | undefined;
}) {
  const nameCase = useHeroNameCase();
  const layout = monogramLayout(letters ? Array.from(letters) : defaultMonogramLetters(name));
  const facts = [kicker, location.toUpperCase()].filter(Boolean).join("  ·  ");
  return (
    <View style={styles.photoWrap}>
      {photoUri ? <MeltingPhoto uri={photoUri} groundColour={groundColour} name={name} onOpen={onOpenPhoto} /> : null}
      <View style={styles.photoBody}>
        <MonogramMark
          layout={layout}
          colour={heroText}
          shadow={null}
          style={photoUri ? { marginTop: -Math.round(layout.height * MARK_OVER_PHOTO) } : undefined}
        />
        <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
          <NameText style={withScriptRoom([styles.name, { color: heroText }, pickedFace(styles.name, pickedFont)])} numberOfLines={nameLines(name, 2)} adjustsFontSizeToFit minimumFontScale={0.6}>
            {letterName(name, "upper", nameCase)}
          </NameText>
          {tick}
        </View>
        {facts ? <Text style={[styles.facts, { color: heroSub }]} numberOfLines={2}>{facts}</Text> : null}
        <View style={styles.details}>{details}</View>
      </View>
    </View>
  );
}

/** The mark drawn `scale` times its size: every measure of every letter. */
export function scaleMonogramLayout(layout: MonogramLayout, scale: number): MonogramLayout {
  const by = (n: number) => n * scale;
  return {
    width: by(layout.width),
    height: by(layout.height),
    glyphs: layout.glyphs.map(g => ({
      ...g,
      fontSize: by(g.fontSize),
      left: by(g.left),
      top: by(g.top),
      width: by(g.width),
      lineHeight: by(g.lineHeight),
      paddingLeft: by(g.paddingLeft),
    })),
  };
}

/** Gilda Display's capitals, as a share of the size (0.70 on average, measured), with room to spare. */
const LETTERHEAD_CAPS_ADVANCE = 0.72;
const LETTERHEAD_SIZE_MAX = 46;
const LETTERHEAD_SIZE_MIN = 22;
/** Between the mark and the name, and the top's side padding. */
const LETTERHEAD_GAP = 12;
const LETTERHEAD_SIDE = 20;

/**
 * The size Letterhead's name is drawn at in a top `width` wide, with the
 * mark beside it as tall as the name's lines: the mark's width grows with the
 * size, so both are solved together. `markRatio` is the mark's width over its height.
 */
export function letterheadNameSize(name: string, width: number, markRatio: number, nameCase: NameCase | null = null): number {
  const { first, joiner, second } = backdropName(name, nameCase);
  const lines = second ? 2 : 1;
  const longest = Math.max(first.length, second.length + (joiner ? joiner.length * 0.3 + 0.5 : 0));
  if (longest === 0 || width <= 0) return LETTERHEAD_SIZE_MAX;
  const room = width - LETTERHEAD_SIDE * 2 - LETTERHEAD_GAP;
  const size = room / (longest * LETTERHEAD_CAPS_ADVANCE + markRatio * lines * 1.05);
  return Math.floor(Math.max(LETTERHEAD_SIZE_MIN, Math.min(LETTERHEAD_SIZE_MAX, size)));
}

/**
 * Letterhead's top (hero 'letterhead'), owner 2026-12-04 ("D"): their
 * monogram small on the left, as tall as their name beside it in Gilda
 * capitals on two lines (a joining word set small before the second, as on
 * Backdrop), like headed paper. Then a fine rule, what they do on the left
 * and where on the right, and the usual details.
 */
export function LetterheadHero({
  pickedFont = null,
  name,
  kicker,
  location,
  heroText,
  heroSub,
  details,
  tick,
  letters,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  kicker: string;
  location: string;
  heroText: string;
  heroSub: string;
  details: React.ReactNode;
  tick: React.ReactNode;
  letters?: string | undefined;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const full = monogramLayout(letters ? Array.from(letters) : defaultMonogramLetters(name));
  const ratio = full.height > 0 ? full.width / full.height : 0;
  const { first, joiner, second } = backdropName(name, nameCase);
  const size = letterheadNameSize(name, width, ratio, nameCase);
  const line = Math.round(size * 1.05);
  const mark = full.height > 0 ? scaleMonogramLayout(full, (line * (second ? 2 : 1)) / full.height) : full;
  const place = location.trim();
  return (
    <View style={styles.letterWrap} onLayout={onLayout}>
      {/* The row is always there, so the name is always read out; it's drawn once its width is known. */}
      <View style={styles.letterRow}>
        {width > 0 ? <MonogramMark layout={mark} colour={heroText} shadow={null} style={styles.letterMark} /> : null}
        <View style={styles.letterName} accessible accessibilityRole="header" accessibilityLabel={name}>
          {width > 0 ? (
            <>
              <NameText style={withScriptRoom([styles.letterCaps, { color: heroText, fontSize: size, lineHeight: line }, pickedFace({ fontSize: size }, pickedFont, { lines: [first, second], ownFamily: "GildaDisplay-Regular" })])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{first}</NameText>
              {second ? (
                <View style={styles.letterSecond}>
                  {joiner ? <Text style={[styles.letterJoiner, { color: heroText, fontSize: Math.max(10, Math.round(size * 0.26)) }]}>{joiner}</Text> : null}
                  <Text style={withScriptRoom([styles.letterCaps, { color: heroText, fontSize: size, lineHeight: line }, pickedFace({ fontSize: size }, pickedFont, { lines: [first, second], ownFamily: "GildaDisplay-Regular" })])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{second}</Text>
                </View>
              ) : null}
            </>
          ) : null}
        </View>
        {tick ? <View style={styles.letterTick}>{tick}</View> : null}
      </View>
      <View style={[styles.letterRule, { backgroundColor: heroSub }]} />
      <View style={styles.letterFacts}>
        <Text style={[styles.letterFact, { color: heroSub }]} numberOfLines={1}>{kicker.toUpperCase()}</Text>
        <Text style={[styles.letterFact, styles.letterFactRight, { color: heroSub }]} numberOfLines={1}>{place.toUpperCase()}</Text>
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  letterWrap: { width: "100%", paddingHorizontal: LETTERHEAD_SIDE, marginTop: 18, marginBottom: 30 },
  letterRow: { flexDirection: "row", alignItems: "center", gap: LETTERHEAD_GAP },
  letterMark: { marginTop: 0, marginBottom: 0 },
  letterName: { flexShrink: 1 },
  letterCaps: { fontFamily: "GildaDisplay-Regular", letterSpacing: 0.2, includeFontPadding: false },
  letterSecond: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  letterJoiner: { fontFamily: "GildaDisplay-Regular", letterSpacing: 1.5, includeFontPadding: false },
  letterTick: { alignSelf: "flex-start", marginTop: 6 },
  letterRule: { height: StyleSheet.hairlineWidth, opacity: 0.6, marginTop: 20, marginBottom: 9 },
  letterFacts: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  letterFact: { fontFamily: "HankenGrotesk-Medium", fontSize: 8.5, lineHeight: 13, letterSpacing: 2.4, flexShrink: 1 },
  letterFactRight: { textAlign: "right" },
  photoWrap: { width: "100%", marginBottom: 30 },
  photoBody: { alignItems: "center", paddingHorizontal: 24 },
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
