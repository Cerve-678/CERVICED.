// src/features/providers/heroes/VelvetHero.tsx
//
// The Velvet page style (pageStyles hero 'velvetCurtain', heading 'velvetTab',
// cards 'velvetTab', buttonShape 'metalPill', metalRows), after the owner's
// bylaideldn booking page (2026-12-01, mockup Velvet.html): a curtain of soft
// light down the whole page (VelvetCurtain behind everything; the content
// area itself is plain, owner 2026-12-02), the whole name together in
// a big script filled with brushed metal (owner, 2026-12-01: "the business
// name should be together", in cursive), and the hours, contact and Book
// buttons as brushed-metal pills. The metal
// is worked out from the accent, so a rose accent gives rose gold and a grey
// one silver.
import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { ChromeText } from "./ChromeText";
import { scriptWidth } from "./ObjectHero";
import { pickedChromeBox, pickedFamily, pickedMeasure } from "./pickedFace";

/** The middle tone of the metal: the accent, lifted when it's too dark to shine. */
function metalBase(accent: string): string {
  return isDarkColor(accent) ? blend(accent, "#FFFFFF", 0.38) : accent;
}

/** The brushed metal across a pill, left to right: deep, the tone, a bright streak, the tone, deep. */
export function velvetMetal(accent: string): [string, string, string, string, string] {
  const base = metalBase(accent);
  return [blend(base, "#000000", 0.5), base, blend(base, "#FFFFFF", 0.62), blend(base, "#000000", 0.08), blend(base, "#000000", 0.55)];
}

/** The ink that reads on the metal: light on a deep metal, dark on a pale one. */
export function velvetMetalInk(accent: string): string {
  return isDarkColor(blend(metalBase(accent), "#000000", 0.25)) ? "#FFF8EC" : "#2A1C13";
}

/** The name's metal, top to foot: pale, the tone, then deep. */
export function velvetNameStops(accent: string, onDark: boolean): readonly (readonly [number, string])[] {
  const base = metalBase(accent);
  return onDark
    ? [[0, blend(base, "#FFFFFF", 0.72)], [0.45, blend(base, "#FFFFFF", 0.3)], [1, blend(base, "#000000", 0.25)]]
    : [[0, blend(base, "#000000", 0.2)], [0.6, blend(base, "#000000", 0.5)], [1, blend(base, "#000000", 0.62)]];
}

/** Brushed metal behind a pill or button. Fills its parent, under the text. */
export function VelvetSheen({ accent, radius = 999 }: { accent: string; radius?: number }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}>
      <LinearGradient
        colors={velvetMetal(accent)}
        locations={[0, 0.3, 0.5, 0.68, 1]}
        start={{ x: 0, y: 0.35 }}
        end={{ x: 1, y: 0.65 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

/** The curtain's folds: dark and lit stripes, repeated across the page. On a
 *  pale page the folds are a deeper tone of the page's own colour and the lit
 *  edges a soft sheen, so it reads as velvet rather than white stripes on a
 *  washed-out page (user, 12-04: "adjust for light colours"). */
export function curtainColours(heroColour: string): [string, string, ...string[]] {
  const onDark = isDarkColor(heroColour);
  const fold = onDark ? "rgba(0,0,0,0.22)" : /^#[0-9a-f]{6}$/i.test(heroColour) ? withAlpha(blend(heroColour, "#000000", 0.42), 0.16) : "rgba(90,60,40,0.1)";
  const lit = onDark ? "rgba(255,226,190,0.07)" : "rgba(255,255,255,0.24)";
  const clear = "rgba(0,0,0,0)";
  const one = [clear, fold, clear, lit];
  return [clear, clear, ...Array.from({ length: 9 }, () => one).flat()];
}

/** Velvet's curtain of soft light behind the whole page, over the theme's
 *  backdrop and under everything else (drawn where Sheer draws its veil). */
export function VelvetCurtain({ heroColour, style }: { heroColour: string; style?: StyleProp<ViewStyle> }) {
  const onDark = isDarkColor(heroColour);
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <LinearGradient colors={curtainColours(heroColour)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      {/* A soft light from above. */}
      <LinearGradient
        colors={onDark ? ["rgba(214,170,120,0.18)", "rgba(0,0,0,0)"] : ["rgba(255,255,255,0.26)", "rgba(255,255,255,0)"]}
        locations={[0, 0.5]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

/** How wide a line of the name is in Great Vibes, in sizes, with room for its swashes. */
export function velvetLineWidth(line: string): number {
  return scriptWidth(line) * 1.12;
}

/** Room round the name for the swashes and tails past its letters, which the
 *  phone's SVG would otherwise crop (owner, 2026-12-02: the name "is cut off"). */
const NAME_BLEED = 28;

export function VelvetHero({
  pickedFont = null,
  name,
  kicker,
  location,
  heroText,
  heroIsDark,
  accent,
  details,
  tick,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do ("WIGS · INSTALLS"). */
  kicker: string;
  location: string;
  heroText: string;
  heroIsDark: boolean;
  accent: string;
  /** Stars, years and the slots pill (or a link-only provider's Book block). */
  details: React.ReactNode;
  /** The verified tick, when they have one. */
  tick: React.ReactNode;
}) {
  const stops = velvetNameStops(accent, heroIsDark);
  // Great Vibes' capitals are swashes about a size wide and its small letters
  // a third, so each line is fitted from its own measured width (Object's
  // table), with room for the swashes at each end. Measuring the whole name
  // once and sharing it out let a line of capitals ("BKN") run off the edge.
  const text = name.trim();
  return (
    <View style={styles.wrap}>
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        <View style={styles.name}>
          <ChromeText
            text={text}
            fontFamily={pickedFamily(pickedFont, "GreatVibes_400Regular")}
            dropCap
            fontSize={70}
            // Great Vibes' own widths, or the picked font's.
            measure={pickedMeasure(pickedFont) ?? velvetLineWidth}
            stops={stops}
            depth={0}
            // A picked font whose letters reach higher or lower gets a box they fit.
            {...pickedChromeBox(pickedFont, { lineRatio: 1.7, descent: 0.3 })}
            maxLines={2}
            bleed={NAME_BLEED}
          />
        </View>
        {tick}
      </View>
      {location ? (
        <Text style={[styles.where, { color: heroText }]} numberOfLines={2}>{location}</Text>
      ) : null}
      {kicker ? <Text style={[styles.kicker, { color: heroText }]} numberOfLines={2}>{kicker.toUpperCase()}</Text> : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", paddingTop: 16, paddingBottom: 28, paddingHorizontal: 12, marginBottom: 14 },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", alignSelf: "stretch", gap: 4 },
  name: { flexShrink: 1, flexGrow: 1 },
  where: { fontFamily: "Montserrat-Medium", fontSize: 12, lineHeight: 17, marginTop: 10, textAlign: "center" },
  kicker: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 15, letterSpacing: 2.2, marginTop: 4, textAlign: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 14 },
});
