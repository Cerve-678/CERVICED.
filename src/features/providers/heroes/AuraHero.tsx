// Custom's Aura top (owner's pick 8 from the 2026-11-29 hero ideas board):
// no photo. Soft clouds of the provider's own colours drift slowly behind a
// floating logo, the name in thin lowercase under it, what they do and where
// in spaced caps, and the stars, years and slots pill on a pane of glass.
// For providers who don't have good photos yet: their colours do the work.

import React, { useEffect, useId, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View, type TextStyle } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { blend, isDarkColor } from "../../../constants/providerThemes";

/** How far the aura reaches up behind the profile's top padding. */
const AURA_REACH = 140;
/** How far it reaches down behind the top of the content sheet, which rises over the hero with round corners. */
const AURA_UNDER = 60;

/** The warm cloud mixed into the accent for the third blob, so a single-hue theme still has some movement in it. */
const AURA_WARM = "#F1C9A8";

/** The ink on the aura: it follows the page colour the clouds float on. */
export function auraInk(sheetColour: string): { text: string; sub: string; glass: string; glassEdge: string } {
  return isDarkColor(sheetColour)
    ? { text: "#F7EEF2", sub: "rgba(247,238,242,0.74)", glass: "rgba(20,14,18,0.38)", glassEdge: "rgba(255,255,255,0.14)" }
    : { text: "#2A1F25", sub: "rgba(42,31,37,0.7)", glass: "rgba(255,255,255,0.42)", glassEdge: "rgba(255,255,255,0.7)" };
}

/** The three cloud colours, from the provider's accent and backdrop. */
export function auraColours(accent: string, heroColour: string, sheetColour: string): readonly [string, string, string] {
  const dark = isDarkColor(sheetColour);
  return [
    accent,
    blend(accent, heroColour, 0.5),
    dark ? blend(accent, "#000000", 0.45) : blend(accent, AURA_WARM, 0.6),
  ];
}

interface Blob {
  colour: string;
  size: number;
  /** Where its centre starts, as a fraction of the field's width and height. */
  x: number;
  y: number;
  /** How far it drifts, in points, and how long one drift takes. */
  dx: number;
  dy: number;
  duration: number;
}

/** One soft cloud: a circle of colour fading to nothing at its edge. */
function AuraBlob({ blob, still }: { blob: Blob; still: boolean }) {
  const id = useId().replace(/:/g, "");
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      drift.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: blob.duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: blob.duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift, still, blob.duration]);
  const translateX = drift.interpolate({ inputRange: [0, 1], outputRange: [0, blob.dx] });
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [0, blob.dy] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.blob,
        {
          width: blob.size,
          height: blob.size,
          left: `${blob.x * 100}%`,
          top: `${blob.y * 100}%`,
          marginLeft: -blob.size / 2,
          marginTop: -blob.size / 2,
          transform: [{ translateX }, { translateY }],
        },
      ]}
    >
      <Svg width={blob.size} height={blob.size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={blob.colour} stopOpacity={0.85} />
            <Stop offset="0.45" stopColor={blob.colour} stopOpacity={0.5} />
            <Stop offset="1" stopColor={blob.colour} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={blob.size} height={blob.size} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

export function AuraHero({
  name,
  kicker,
  location,
  accent,
  heroColour,
  sheetColour,
  pickedNameStyle,
  renderLogo,
  tick,
  details,
}: {
  name: string;
  /** What they do, "LASHES · BROWS". */
  kicker: string;
  location: string;
  accent: string;
  /** The theme's backdrop colour, mixed into the second cloud. */
  heroColour: string;
  /** The page colour the clouds float on. */
  sheetColour: string;
  /** The Business Name Font they picked, at this top's size, or null for the thin lowercase. */
  pickedNameStyle: TextStyle | null;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then(on => { if (live) setStill(on); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", on => setStill(on));
    return () => { live = false; sub.remove(); };
  }, []);

  const ink = auraInk(sheetColour);
  const [one, two, three] = auraColours(accent, heroColour, sheetColour);
  const blobs: Blob[] = [
    { colour: one, size: 380, x: 0.12, y: 0.22, dx: 60, dy: 40, duration: 12000 },
    { colour: two, size: 340, x: 0.92, y: 0.55, dx: -50, dy: -30, duration: 14000 },
    { colour: three, size: 300, x: 0.35, y: 0.9, dx: 50, dy: -24, duration: 16000 },
  ];
  const caps = [kicker, location.split(",")[0]?.trim()].filter(Boolean).join(" · ").toUpperCase();

  return (
    <View style={styles.wrap}>
      <View style={[styles.field, { backgroundColor: sheetColour }]} pointerEvents="none">
        {blobs.map((blob, index) => <AuraBlob key={index} blob={blob} still={still} />)}
      </View>
      <View style={styles.logo}>{renderLogo(104)}</View>
      <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.nameRow}>
        <Text
          style={[styles.name, { color: ink.text }, pickedNameStyle ?? styles.thin]}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.55}
        >
          {pickedNameStyle ? name : name.toLowerCase()}
        </Text>
        {tick}
      </View>
      {caps ? <Text style={[styles.caps, { color: ink.sub }]} numberOfLines={2}>{caps}</Text> : null}
      <View style={[styles.glass, { backgroundColor: ink.glass, borderColor: ink.glassEdge }]}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingHorizontal: 24, paddingTop: 34, paddingBottom: 40, gap: 10 },
  // Up behind the top padding, and down behind the sheet's rounded corners.
  field: { position: "absolute", top: -AURA_REACH, left: 0, right: 0, bottom: -AURA_UNDER, overflow: "hidden" },
  blob: { position: "absolute" },
  logo: { alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%", marginTop: 12 },
  name: { flexShrink: 1, fontSize: 44, lineHeight: 50, textAlign: "center" },
  thin: { fontFamily: "Jost-Light", letterSpacing: -0.5 },
  caps: { fontFamily: "HankenGrotesk-Medium", fontSize: 11, letterSpacing: 3.5, textAlign: "center" },
  glass: {
    marginTop: 14,
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: "100%",
  },
});
