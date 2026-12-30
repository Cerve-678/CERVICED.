// src/features/providers/heroes/DollHero.tsx
//
// The Chrome Doll page style (pageStyles hero 'dollTop', heading
// 'dollScript', button 'dollPill'), picked by the owner on 2026-12-01 from
// the Pinterest-led chrome mockups (the pink chrome "Asap", "Chrome Doll |
// Y2K Pop Shopify"). The name in a big script of pink chrome rimmed in
// silver, long spiky Y2K stars, what they do in silver chrome italic caps.
// The pink is the provider's own accent made vivid (neonHue), so a brown or
// plum accent makes its own chrome rather than everyone getting pink.
//
// Owner, 2026-12-01: the name now matches the section titles (dollScript):
// the same pale chrome rimmed in dark ink (dollStops), and the whole name in
// the script, on two lines when it's long, rather than
// a third word dropping into the caps under it.

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { ChromeText } from "./ChromeText";
import { neonHue } from "./ChromeHero";
import { blend } from "../../../constants/providerThemes";
import { pickedChromeBox, pickedFamily, pickedMeasure } from "./pickedFace";

/** The accent as chrome, for the name and the section titles alike: mostly
 *  white with a soft tint of the accent's hue (made vivid, then washed pale),
 *  banded top to foot like polished metal, with no dark horizon. Owner,
 *  2026-12-01: the name was a strong colour with a dark band across it and the
 *  titles read pale, so both now use this pale chrome and match at any size. */
export function dollStops(accent: string): readonly (readonly [number, string])[] {
  const hue = neonHue(accent, 0.55);
  return [
    [0, blend(hue, "#FFFFFF", 0.85)],
    [0.3, "#FFFFFF"],
    [0.55, blend(hue, "#FFFFFF", 0.72)],
    [0.75, blend(hue, "#FFFFFF", 0.5)],
    [0.9, blend(hue, "#FFFFFF", 0.8)],
    [1, "#FFFFFF"],
  ];
}

/** How far Parisienne's y, g and j hang under the baseline (0.45 of the
 *  size), plus the dark rim and the shadow round them, so ChromeText's box
 *  reaches their tails (owner, 2026-12-02: the name's y and j were cut off). */
export const PARISIENNE_DESCENT = 0.58;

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
  pickedFont = null,
  name,
  kicker,
  heroText,
  accent,
  renderLogo,
  details,
  tick,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  kicker: string;
  heroText: string;
  accent: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
}) {
  const hue = neonHue(accent, 0.55);
  const script = name.trim();
  const caps = kicker.toUpperCase();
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
        dropCap
        fontFamily={pickedFamily(pickedFont, "Parisienne-Regular")}
        // A picked font is fitted from its own widths.
        measure={pickedMeasure(pickedFont)}
        maxLines={2}
        // Owner, 2026-12-01: slightly smaller (it was 108 and 84).
        fontSize={script.length <= 6 ? 92 : 72}
        // Parisienne's real letter width, so a long name breaks onto two lines instead of running off the edges.
        advance={0.52}
        // A picked font whose letters reach higher or lower gets a box they fit.
        {...pickedChromeBox(pickedFont, { lineRatio: 1.55, descent: PARISIENNE_DESCENT })}
        stops={dollStops(accent)}
        // A dark ink rim, as the section titles have on the page.
        outline="#1C1E22"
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
