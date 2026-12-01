// src/features/providers/heroes/VelvetHero.tsx
//
// The Velvet page style (pageStyles hero 'velvetCurtain', heading 'velvetTab',
// cards 'velvetTab', buttonShape 'metalPill', metalRows), after the owner's
// bylaideldn booking page (2026-12-01, mockup Velvet.html): a curtain of soft
// light behind the name, the name huge in a thin lowercase serif filled with
// brushed metal, a short first word ("the", "by") stacked small beside it,
// and the hours, contact and Book buttons as brushed-metal pills. The metal
// is worked out from the accent, so a rose accent gives rose gold and a grey
// one silver.
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { blend, isDarkColor } from "../../../constants/providerThemes";
import { ChromeText } from "./ChromeText";

/** A first word this short is stacked small beside the rest of the name. */
const STACK_MAX_LETTERS = 3;

/** The name split for the top: a short first word stacked small ("THE"), and the rest. */
export function velvetNameParts(name: string): { stack: string; rest: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  if (words.length > 1 && /^[a-z]+$/i.test(first) && first.length <= STACK_MAX_LETTERS) {
    return { stack: first.toUpperCase(), rest: words.slice(1).join(" ") };
  }
  return { stack: "", rest: words.join(" ") };
}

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

/** The curtain's folds: dark and lit stripes, repeated across the top. */
function curtainColours(onDark: boolean): string[] {
  const fold = onDark ? "rgba(0,0,0,0.22)" : "rgba(90,60,40,0.08)";
  const lit = onDark ? "rgba(255,226,190,0.07)" : "rgba(255,255,255,0.5)";
  const clear = "rgba(0,0,0,0)";
  const one = [clear, fold, clear, lit];
  return Array.from({ length: 9 }, () => one).flat().concat(clear);
}

export function VelvetHero({
  name,
  kicker,
  location,
  heroText,
  heroIsDark,
  accent,
  details,
  tick,
}: {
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
  const { stack, rest } = velvetNameParts(name);
  const colours = curtainColours(heroIsDark);
  const stops = velvetNameStops(accent, heroIsDark);
  const stackInk = heroIsDark ? blend(metalBase(accent), "#FFFFFF", 0.45) : blend(metalBase(accent), "#000000", 0.4);
  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={colours as unknown as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {/* A soft light from above, fading into the page. */}
      <LinearGradient
        colors={heroIsDark ? ["rgba(214,170,120,0.18)", "rgba(0,0,0,0)"] : ["rgba(255,255,255,0.55)", "rgba(255,255,255,0)"]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        {stack ? (
          <View style={styles.stack} importantForAccessibility="no-hide-descendants">
            {[...stack].map((letter, i) => (
              <Text key={`${i}-${letter}`} style={[styles.stackLetter, { color: stackInk }]}>{letter}</Text>
            ))}
          </View>
        ) : null}
        <View style={styles.name}>
          <ChromeText
            text={rest.toLowerCase()}
            fontFamily="BodoniModa-Regular"
            fontSize={72}
            advance={0.5}
            stops={stops}
            depth={0}
            letterSpacing={-1.5}
            lineRatio={1.25}
            maxLines={2}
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
  wrap: { width: "100%", alignItems: "center", paddingTop: 22, paddingBottom: 28, paddingHorizontal: 16, marginBottom: 14, overflow: "hidden" },
  nameRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center", alignSelf: "stretch", gap: 4 },
  stack: { alignItems: "center", marginBottom: 22 },
  stackLetter: { fontFamily: "BodoniModa-Regular", fontSize: 13, lineHeight: 14 },
  name: { flexShrink: 1, flexGrow: 1 },
  where: { fontFamily: "Montserrat-Medium", fontSize: 12, lineHeight: 17, marginTop: 10, textAlign: "center" },
  kicker: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 15, letterSpacing: 2.2, marginTop: 4, textAlign: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 14 },
});
