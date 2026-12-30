// src/features/providers/heroes/CrossoverHero.tsx
//
// The Crossover page style, from the bbukkstheebrand booking page the owner
// sent on 2026-12-01. Every title is two words that crash into each other:
// heavy capitals in the page's ink with a handwritten word in the accent
// written through them ("BOOKING" crossed by "Policies"), glowing softly on
// a dark page (heading 'crossCaps', CrossoverTitle). The top (hero
// 'crossoverTop') has "THANK YOU FOR CHOOSING" over the whole name in a big
// serif in the accent, what they do and their area in spaced caps, and up
// to two chosen photos as overlapping circles on the right with the logo as
// a small third circle on them. The stars and Stay updated sit side by side
// under it (owner, 2026-12-02: the logo, stars and Stay updated took a line
// each).

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import { GlowText } from "./NeonHero";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { tr } from "../../../i18n";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";
import { NameText } from "./NameText";

/** Each section's two words: the capitals, then the handwritten word through them. */
export const CROSSOVER_WORDS: Record<PageSectionKey, [string, string]> = {
  about: ["THE ARTIST", "Meet"],
  policies: ["BOOKING", "Policies"],
  services: ["THE", "Services"], // owner, 2026-12-02: "Services", not "Menu"
  reviews: ["THE", "Reviews"],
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

/** Room on every side of the handwritten word for its glow: a text shadow is
 *  cut off at the text's box, which showed as a square halo (owner,
 *  2026-12-02, twice: first top and bottom, then the sides). Padded in, then
 *  taken back with a margin, so layout is unchanged. */
const GLOW_PAD = 44; // past the widest halo's blur (26 × 1.2), or its edge shows square

/** Four halos kept close to the letters, brighter than Neon's two (owner,
 *  2026-12-02: "more glowy"). No wide one: a 40+ blur spreads a whole word
 *  into one faint haze that reads as a box round it ("square outline"). */
const CROSSOVER_HALOS = [26, 16, 9, 4];

/**
 * Crossover's handwritten word, glowing on a light page as well as a dark one
 * (owner, 2026-12-02: "more glowy", twice): Neon's layered halos (GlowText), with
 * room round the letters so the glow fades out rather than stopping square.
 */
export function CrossoverScript({
  text,
  colour,
  sheet,
  style,
  containerStyle,
}: {
  text: string;
  colour: string;
  /** The page's colour: a pale page takes a stronger halo, since a glow
   *  fades into white far sooner than into black (owner: "especially for
   *  whiter content areas"). */
  sheet: string;
  style: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const dark = isDarkColor(sheet);
  // The room goes on top of the word's own side padding (its swashes'),
  // which would otherwise win over a plain `padding`.
  const ownSide = Number(StyleSheet.flatten(style)?.paddingHorizontal ?? 0);
  return (
    <View style={styles.glowRoom} pointerEvents="none">
      <View style={containerStyle}>
        <GlowText
          style={[style, styles.glowPad, { paddingHorizontal: ownSide + GLOW_PAD }]}
          // On a dark page the letters are a near-white core in the colour, as
          // a lit tube is, with a softer halo: a full-strength light glow round
          // light letters smudged them ("Services" on Wine, Brown and Black).
          tube={dark ? blend(colour, "#FFFFFF", 0.55) : colour}
          glow={colour}
          strength={dark ? 0.7 : 1.2}
          halos={CROSSOVER_HALOS}
          numberOfLines={1}
        >
          {text}
        </GlowText>
      </View>
    </View>
  );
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
  const scriptColour = accentOnSheet(accent, sheet, 3);
  // A long word (a Custom section's own) drawn smaller to fit the page, at
  // most 0.6 of the size down; the glow's layers must all be the same size,
  // so it's sized here rather than with adjustsFontSizeToFit.
  const fullSize = size * 2.5;
  const scriptSize = Math.round(Math.max(fullSize * 0.6, Math.min(fullSize, SCRIPT_ROOM / Math.max(1, script.length * SCRIPT_ADVANCE))));
  const scriptFirst = section === "about" && !custom;
  const scriptText = script ? (
    <CrossoverScript
      text={script}
      colour={scriptColour}
      sheet={sheet}
      style={[styles.script, { fontSize: scriptSize, lineHeight: Math.round(scriptSize * 1.5) }]}
      containerStyle={scriptFirst ? { marginBottom: -Math.round(scriptSize * 0.72), marginRight: size * 3 } : { marginTop: caps ? -Math.round(scriptSize * 0.72) : 0, marginLeft: caps ? size * 2.2 : 0 }}
    />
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
  const nameCase = useHeroNameCase();
  const uris = photoUris.slice(0, 2);
  // The circles' box: two photos overlap down it; the logo sits on its lower left.
  const circlesHeight = uris.length > 1 ? CIRCLE + CIRCLE_DROP : CIRCLE + LOGO_CIRCLE * 0.45;
  // The name in the accent where it reads clearly on the top; where it
  // doesn't (a top in a shade of the accent), the top's own ink.
  const nameColour = contrastRatio(accent, groundColour) >= 3 ? accent : heroText;
  const place = location.trim();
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
          <NameText
            style={withScriptRoom([styles.name, { color: nameColour, fontSize: nameSize, lineHeight: Math.round(nameSize * 1.02) }, pickedNameStyle && { fontFamily: pickedNameStyle.fontFamily }])}
            numberOfLines={nameLines(name, 3)}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            accessibilityRole="header"
            accessibilityLabel={name}
          >
            {letterName(name, "upper", nameCase)}
          </NameText>
          {phrase ? <Text style={[styles.what, { color: nameColour }]} numberOfLines={2}>{phrase.toUpperCase()}</Text> : null}
          {place || tick ? (
            <View style={styles.pin}>
              {place ? <Ionicons name="location-sharp" size={11} color={heroText} /> : null}
              {place ? <Text style={[styles.pinText, { color: heroText }]} numberOfLines={2}>{place.toUpperCase()}</Text> : null}
              {tick}
            </View>
          ) : null}
        </View>
        {uris.length > 0 ? (
          <View style={[styles.circles, { height: circlesHeight }]}>
            {uris.map((_, index) => circle(index))}
            {/* The logo as a third, smaller circle over the photos' lower left. */}
            <View style={[styles.logoCircle, { top: circlesHeight - LOGO_CIRCLE - 6, backgroundColor: groundColour }]}>
              <View style={styles.logoNoGap}>{renderLogo(LOGO_CIRCLE)}</View>
            </View>
          </View>
        ) : (
          <View style={styles.logoOnly}><View style={styles.logoNoGap}>{renderLogo(112)}</View></View>
        )}
      </View>
      {/* The stars, years and Stay updated side by side, wrapping if they don't fit. */}
      <View style={styles.foot}>{details}</View>
    </View>
  );
}

/** The width a handwritten word has, and Mrs Saint Delafield's rough letter
 *  width as a share of its size, for sizing a long word to fit. */
const SCRIPT_ROOM = 290;
const SCRIPT_ADVANCE = 0.42;

const CIRCLE = 120;
/** How far the second photo circle drops below the first. */
const CIRCLE_DROP = CIRCLE * 0.7;
const LOGO_CIRCLE = 60;

const styles = StyleSheet.create({
  title: { alignItems: "center", alignSelf: "center", marginBottom: 16, maxWidth: "100%" },
  caps: { fontFamily: "Montserrat-ExtraBold", letterSpacing: -0.2, textAlign: "center" },
  // The script's loops reach past its letters and RN clips outside the text
  // box (and iOS clips a text shadow at it): a 1.5x line and room either side.
  script: { fontFamily: "MrsSaintDelafield-Regular", paddingHorizontal: 18, textAlign: "center" },
  glowRoom: { margin: -GLOW_PAD },
  glowPad: { padding: GLOW_PAD },
  wrap: { width: "100%", paddingHorizontal: 18, paddingBottom: 20 },
  top: { flexDirection: "row", alignItems: "center" },
  left: { flex: 1, paddingTop: 8, paddingRight: 6, zIndex: 1 },
  kicker: { fontFamily: "Montserrat-ExtraBold", fontSize: 8, lineHeight: 12, letterSpacing: 2.6 },
  name: { fontFamily: "DMSerifDisplay-Regular", marginTop: 16, letterSpacing: -0.4 },
  what: { fontFamily: "Montserrat-Medium", fontSize: 9, lineHeight: 13, letterSpacing: 3, marginTop: 8 },
  pin: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 18 },
  pinText: { fontFamily: "Montserrat-ExtraBold", fontSize: 8, letterSpacing: 2.2, flexShrink: 1 },
  circles: { width: CIRCLE + 40 },
  circle: { position: "absolute", width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, borderWidth: 3, overflow: "hidden" },
  circleOne: { top: 0, left: 0 },
  circleTwo: { top: CIRCLE_DROP, left: 40 },
  // A ring of the top's own colour round the logo, so it reads as cut over the photos.
  logoCircle: { position: "absolute", left: -6, padding: 3, borderRadius: LOGO_CIRCLE / 2 + 3 },
  // HeroLogo keeps 20pt under itself; taken back so it sits where it's put.
  logoNoGap: { marginBottom: -20 },
  logoOnly: { width: 128, alignItems: "center", justifyContent: "center" },
  foot: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: 12, rowGap: 8, marginTop: 16 },
});
