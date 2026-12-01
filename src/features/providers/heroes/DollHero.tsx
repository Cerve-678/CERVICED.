// src/features/providers/heroes/DollHero.tsx
//
// The Chrome Doll page style (pageStyles hero 'dollTop', heading
// 'dollScript', button 'dollPill'), picked by the owner on 2026-12-01 from
// the Pinterest-led chrome mockups (the pink chrome "Asap", "Chrome Doll |
// Y2K Pop Shopify"). The name in a big script of pink chrome rimmed in
// silver, long spiky Y2K stars, what they do in silver chrome italic caps.
// The pink is the provider's own accent made vivid (neonHue), so a brown or
// plum accent makes its own chrome rather than everyone getting pink.

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { ChromeText } from "./ChromeText";
import { neonHue } from "./ChromeHero";
import { blend } from "../../../constants/providerThemes";

/** The accent as chrome: its hue made vivid, then banded light and dark like
 *  polished metal, top to foot. Without the horizon (owner, 2026-12-01:
 *  "remove the dark strip in chrome doll hero"), the dark band across the
 *  middle of the letters goes and the white fades straight into the colour. */
export function dollStops(accent: string, horizon = true): readonly (readonly [number, string])[] {
  const hue = neonHue(accent, 0.55);
  if (!horizon) {
    return [
      [0, blend(hue, "#FFFFFF", 0.8)],
      [0.2, blend(hue, "#FFFFFF", 0.4)],
      [0.4, "#FFFFFF"],
      [0.54, blend(hue, "#FFFFFF", 0.5)],
      [0.72, hue],
      [0.9, blend(hue, "#FFFFFF", 0.7)],
      [1, blend(hue, "#FFFFFF", 0.35)],
    ];
  }
  return [
    [0, blend(hue, "#FFFFFF", 0.8)],
    [0.2, blend(hue, "#FFFFFF", 0.4)],
    [0.4, "#FFFFFF"],
    [0.5, blend(hue, "#000000", 0.2)],
    [0.56, blend(hue, "#000000", 0.62)],
    [0.72, hue],
    [0.9, blend(hue, "#FFFFFF", 0.7)],
    [1, blend(hue, "#FFFFFF", 0.35)],
  ];
}

/** Polished silver without its black horizon line, for Chrome Doll's top. */
export const DOLL_SILVER: readonly (readonly [number, string])[] = [
  [0, "#7D8894"], [0.2, "#E3E8ED"], [0.45, "#FFFFFF"], [0.62, "#B9C0C8"], [0.82, "#D2D8DE"], [1, "#FFFFFF"],
];

/** The six colours of Chrome Doll's Book pill, top to foot. */
export function dollSheen(accent: string): [string, string, string, string, string, string] {
  const hue = neonHue(accent, 0.55);
  return [blend(hue, "#FFFFFF", 0.75), blend(hue, "#FFFFFF", 0.35), hue, blend(hue, "#000000", 0.55), hue, blend(hue, "#FFFFFF", 0.6)];
}

/** A long four-point Y2K star. */
export function SpikeStar({ size, colour }: { size: number; colour: string }) {
  return (
    <Svg width={size} height={size} viewBox="-50 -50 100 100" pointerEvents="none">
      <Path d="M0-50L5-5 50 0 5 5 0 50-5 5-50 0-5-5Z" fill={colour} />
    </Svg>
  );
}

export function DollHero({
  name,
  kicker,
  heroText,
  accent,
  renderLogo,
  details,
  tick,
}: {
  name: string;
  kicker: string;
  heroText: string;
  accent: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
}) {
  const hue = neonHue(accent, 0.55);
  const words = name.trim().split(/\s+/).filter(Boolean);
  // The script carries one or two words; anything longer goes under it in caps.
  const script = words.slice(0, 2).join(" ");
  const rest = words.slice(2).join(" ");
  const caps = [rest, kicker].filter(Boolean).join(" · ").toUpperCase();
  return (
    <View style={styles.wrap}>
      <View style={[styles.star, styles.starLeft]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SpikeStar size={58} colour={heroText} />
      </View>
      <View style={[styles.star, styles.starRight]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SpikeStar size={30} colour={hue} />
      </View>
      <View style={styles.logo}>{renderLogo(52)}</View>
      <ChromeText
        text={script}
        accessibilityLabel={name}
        fontFamily="Parisienne-Regular"
        fontSize={script.length <= 6 ? 108 : 84}
        advance={0.42}
        lineRatio={1.55}
        stops={dollStops(accent, false)}
        outlineStops={DOLL_SILVER}
        puff={1}
        depth={2}
        glints={[[0.7, 0.22, 24], [0.3, 0.8, 14]]}
      />
      <View style={styles.capsRow}>
        {caps ? (
          <View style={styles.caps}>
            <ChromeText text={caps} fontFamily="Montserrat-ExtraBold" fontSize={18} advance={0.78} letterSpacing={2} stops={DOLL_SILVER} depth={1} lineRatio={1.4} />
          </View>
        ) : null}
        {tick}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", paddingTop: 8, marginBottom: 24, paddingHorizontal: 14 },
  star: { position: "absolute" },
  starLeft: { left: 16, top: 40 },
  starRight: { right: 26, top: 170 },
  logo: { width: 52, height: 52 },
  capsRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", alignSelf: "stretch", gap: 4 },
  caps: { flex: 1, transform: [{ skewX: "-8deg" }] },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 14 },
});
