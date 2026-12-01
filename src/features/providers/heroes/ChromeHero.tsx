// src/features/providers/heroes/ChromeHero.tsx
//
// The Chrome page style's hero (pageStyles hero 'chromeFrames'), from the
// third of the Acuity booking-page templates the owner sent on 2026-12-01
// ("THE hair BAR"). Two chosen photos side by side in chrome frames, the
// first word of the name in bold Playfair capitals filled with a chrome
// gradient, the rest in an Allura script across it, their About on a chrome
// card tilted a little, and their area on a chrome-edged bar. The chrome is
// worked out from the provider's accent (chromeStops), so it suits any colours.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Text as SvgText } from "react-native-svg";
import { HeroPhoto } from "../HeroPhoto";
import { artistNameParts } from "./ArtistHero";
import { blend } from "../../../constants/providerThemes";

/** A chrome sheen from the accent: bright, mid, deep, bright again, the accent, bright. */
export function chromeStops(accent: string): [string, string, ...string[]] {
  return [
    blend(accent, "#FFFFFF", 0.88),
    blend(accent, "#FFFFFF", 0.35),
    blend(accent, "#000000", 0.35),
    blend(accent, "#FFFFFF", 0.72),
    accent,
    blend(accent, "#FFFFFF", 0.86),
  ];
}

/** A chrome edge round its children: the gradient shows as a 2pt border. */
export function ChromeEdge({
  accent,
  fill,
  radius = 6,
  style,
  children,
}: {
  accent: string;
  /** What shows inside the edge. */
  fill: string;
  radius?: number;
  style?: object;
  children: React.ReactNode;
}) {
  return (
    <LinearGradient colors={chromeStops(accent)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: radius, padding: 2 }, style]}>
      <View style={{ borderRadius: Math.max(0, radius - 2), backgroundColor: fill, overflow: "hidden" }}>{children}</View>
    </LinearGradient>
  );
}

export function ChromeHero({
  name,
  location,
  heroText,
  heroIsDark,
  accent,
  shadow,
  about,
  details,
  tick,
  photoUris,
  onOpenPhoto,
  pickedNameStyle,
}: {
  name: string;
  location: string;
  heroText: string;
  heroIsDark: boolean;
  accent: string;
  /** The hero's text shadow over a dark photo, or null. */
  shadow: TextStyle | null;
  /** Their About: Chrome carries it on a tilted card. */
  about: React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Up to two of their chosen photos. */
  photoUris: readonly string[];
  /** Opens a photo full size. Left out in the preview. */
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their Business Name Font for the capitals, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const uris = photoUris.slice(0, 2);
  const { lead, script } = artistNameParts(name);
  const caps = lead.toUpperCase();
  const capsSize = caps.length <= 5 ? 72 : caps.length <= 8 ? 54 : 40;
  const stops = chromeStops(accent);
  // Solid, so the chrome shows only as the edge: a deep tone of the accent on a dark top, a pale one on a light top.
  const panel = heroIsDark ? blend(accent, "#000000", 0.62) : blend(accent, "#FFFFFF", 0.9);
  const area = location.split(",")[0]?.trim() ?? "";
  return (
    <View style={styles.wrap}>
      {uris.length > 0 ? (
        <View style={styles.frames}>
          {uris.map((uri, index) => (
            <ChromeEdge key={uri} accent={accent} fill={blend(accent, "#000000", 0.4)} style={styles.frame}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!onOpenPhoto}
                onPress={() => onOpenPhoto?.(index)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`Photo ${index + 1} of ${uris.length}`}
                style={styles.photo}
              >
                <HeroPhoto uri={uri} />
              </TouchableOpacity>
            </ChromeEdge>
          ))}
        </View>
      ) : null}

      <View style={styles.nameBlock} accessible accessibilityRole="header" accessibilityLabel={name}>
        {pickedNameStyle ? (
          <Text style={[styles.pickedCaps, { color: heroText, fontFamily: pickedNameStyle.fontFamily, fontSize: capsSize, lineHeight: Math.round(capsSize * 1.2) }, shadow]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
            {caps}
          </Text>
        ) : (
          // The capitals filled with the chrome sheen, drawn as SVG text so the gradient runs through the letters.
          <Svg width="100%" height={Math.round(capsSize * 1.15)}>
            <Defs>
              <SvgGradient id="chromeName" x1="0" y1="0" x2="1" y2="1">
                {stops.map((colour, index) => (
                  <Stop key={index} offset={index / (stops.length - 1)} stopColor={colour} />
                ))}
              </SvgGradient>
            </Defs>
            <SvgText
              x="50%"
              y={Math.round(capsSize * 0.92)}
              textAnchor="middle"
              fontFamily="PlayfairDisplay_700Bold"
              fontSize={capsSize}
              letterSpacing={2}
              fill="url(#chromeName)"
            >
              {caps}
            </SvgText>
          </Svg>
        )}
        {script ? (
          <View style={styles.scriptRow}>
            <Text style={[styles.script, { color: heroText }, shadow]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {script.toLowerCase()}
            </Text>
            {tick}
          </View>
        ) : (
          <View style={styles.tickOnly}>{tick}</View>
        )}
      </View>

      <ChromeEdge accent={accent} fill={panel} radius={4} style={styles.aboutCard}>
        <View style={styles.aboutInner}>{about}</View>
      </ChromeEdge>
      {area ? (
        <ChromeEdge accent={accent} fill={panel} radius={4} style={styles.areaBar}>
          <Text style={[styles.area, { color: heroText }]} numberOfLines={1}>{area.toUpperCase()}</Text>
        </ChromeEdge>
      ) : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", marginBottom: 26 },
  frames: { flexDirection: "row", gap: 10, paddingHorizontal: 18, marginTop: 6 },
  frame: { flex: 1 },
  photo: { height: 220 },
  nameBlock: { alignItems: "center", marginTop: 14, paddingHorizontal: 12 },
  pickedCaps: { textAlign: "center", letterSpacing: 2 },
  // Allura's loops reach past its letters and RN clips outside the text box:
  // a 1.5× line and room either side, pulled up over the capitals' foot.
  scriptRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: -26, marginLeft: 60, paddingHorizontal: 12 },
  script: { fontFamily: "Allura-Regular", fontSize: 42, lineHeight: 64, paddingHorizontal: 16, flexShrink: 1 },
  tickOnly: { alignItems: "center" },
  // Tilted a little, like a card dropped on the page.
  aboutCard: { marginTop: 10, marginHorizontal: 22, transform: [{ rotate: "-1.5deg" }] },
  aboutInner: { paddingHorizontal: 16, paddingVertical: 14 },
  areaBar: { marginTop: 16, marginHorizontal: 34 },
  area: { fontFamily: "JosefinSans_400Regular", fontSize: 11, lineHeight: 16, letterSpacing: 3, textAlign: "center", paddingVertical: 10 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16, paddingHorizontal: 16 },
});
