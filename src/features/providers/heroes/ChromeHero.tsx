// src/features/providers/heroes/ChromeHero.tsx
//
// The Chrome page style's hero (pageStyles hero 'chromeFrames'), from the
// third of the Acuity booking-page templates the owner sent on 2026-12-01
// ("THE hair BAR"). Two chosen photos side by side in lit frames, the first
// word of the name in bold Playfair capitals, the rest in an Allura script
// across it, their About on a card tilted a little, and their area on a bar.
//
// It was a metallic chrome sheen at first; the owner didn't like it
// (2026-12-01: "more neon, the lines in section as well"), so every edge,
// the name and the section lines are now lit tubes that glow in the
// provider's accent (chromeGlow), like Neon's sign.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle, type ViewStyle } from "react-native";
import { HeroPhoto } from "../HeroPhoto";
import { artistNameParts } from "./ArtistHero";
import { GlowText } from "./NeonHero";
import { blend, withAlpha } from "../../../constants/providerThemes";

/**
 * The accent as a neon colour: the same hue, pushed bright and saturated, so
 * a dark or muted accent (a deep brown, a dusty rose) still lights up rather
 * than glowing mud. A grey stays grey and lights up white.
 */
export function neonHue(accent: string, lightness: number): string {
  const hex = accent.replace("#", "");
  const channel = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
  const r = channel(0);
  const g = channel(2);
  const b = channel(4);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  let hue = 0;
  if (chroma > 0) {
    if (max === r) hue = ((g - b) / chroma) % 6;
    else if (max === g) hue = (b - r) / chroma + 2;
    else hue = (r - g) / chroma + 4;
  }
  hue = (hue * 60 + 360) % 360;
  const light = (max + min) / 2;
  const sat = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * light - 1));
  // Nearly grey: keep it grey. Otherwise as vivid as a lit tube.
  const s = sat < 0.08 ? 0 : 0.95;
  const c = (1 - Math.abs(2 * lightness - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - c / 2;
  const [r1, g1, b1] =
    hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r1, g1, b1].map(v => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/**
 * The lit tube and its glow, from the accent's hue. On a dark ground the tube
 * is nearly white with the colour glowing round it, like Neon's sign; on a
 * pale one a near-white tube would vanish, so the tube is the colour itself.
 */
export function chromeGlow(accent: string, dark: boolean): { tube: string; glow: string } {
  const lit = neonHue(accent, dark ? 0.6 : 0.5);
  return dark ? { tube: blend(lit, "#FFFFFF", 0.6), glow: lit } : { tube: lit, glow: withAlpha(lit, 0.6) };
}

/** A glow round a lit tube or edge, as a box shadow. */
export function glowShadow(glow: string, strength: number = 1): ViewStyle {
  const px = (n: number) => `${Math.round(n * strength)}px`;
  return { boxShadow: `0 0 ${px(4)} ${glow}, 0 0 ${px(12)} ${glow}, 0 0 ${px(26)} ${glow}` };
}

/** A lit edge round its children: a 2pt tube glowing out from the frame. */
export function ChromeEdge({
  accent,
  dark,
  fill,
  radius = 6,
  style,
  children,
}: {
  accent: string;
  /** Whether it sits on a dark ground. */
  dark: boolean;
  /** What shows inside the edge. */
  fill: string;
  radius?: number;
  style?: ViewStyle;
  children: React.ReactNode;
}) {
  const { tube, glow } = chromeGlow(accent, dark);
  return (
    <View style={[{ borderRadius: radius, borderWidth: 2, borderColor: tube, backgroundColor: fill }, glowShadow(glow), style]}>
      <View style={{ borderRadius: Math.max(0, radius - 2), overflow: "hidden" }}>{children}</View>
    </View>
  );
}

export function ChromeHero({
  name,
  location,
  heroText,
  heroIsDark,
  accent,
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
  const { tube, glow } = chromeGlow(accent, heroIsDark);
  // Solid, so the glow shows only round the edge: a deep tone of the accent on a dark top, a pale one on a light top.
  const panel = heroIsDark ? blend(accent, "#000000", 0.62) : blend(accent, "#FFFFFF", 0.9);
  const area = location.split(",")[0]?.trim() ?? "";
  return (
    <View style={styles.wrap}>
      {uris.length > 0 ? (
        <View style={styles.frames}>
          {uris.map((uri, index) => (
            <ChromeEdge key={uri} accent={accent} dark={heroIsDark} fill={blend(accent, "#000000", 0.4)} style={styles.frame}>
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
        {/* The capitals lit like a neon tube, in their Business Name Font once they pick one.
            No line cap: on the web it clips the glow into a visible box, and it's one word sized to fit. */}
        <GlowText
          style={[styles.caps, { fontSize: capsSize, lineHeight: Math.round(capsSize * 1.2) }, pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null]}
          tube={tube}
          glow={glow}
          strength={heroIsDark ? 1 : 0.5}
        >
          {caps}
        </GlowText>
        {script ? (
          <View style={styles.scriptRow}>
            <Text style={[styles.script, { color: heroText }, heroIsDark ? { textShadowColor: glow, textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {script.toLowerCase()}
            </Text>
            {tick}
          </View>
        ) : (
          <View style={styles.tickOnly}>{tick}</View>
        )}
      </View>

      <ChromeEdge accent={accent} dark={heroIsDark} fill={panel} radius={4} style={styles.aboutCard}>
        <View style={styles.aboutInner}>{about}</View>
      </ChromeEdge>
      {area ? (
        <ChromeEdge accent={accent} dark={heroIsDark} fill={panel} radius={4} style={styles.areaBar}>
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
  caps: { fontFamily: "PlayfairDisplay_700Bold", letterSpacing: 2, textAlign: "center" },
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
