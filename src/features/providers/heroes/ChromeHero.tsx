// src/features/providers/heroes/ChromeHero.tsx
//
// The Chrome page style's hero (pageStyles hero 'chromeFrames'), from the
// third of the Acuity booking-page templates the owner sent on 2026-12-01
// ("THE hair BAR"). Two chosen photos as tilted, overlapping polaroids, the
// first word of the name in bold Playfair capitals, the rest in an Allura
// script across it. The About sits on the page, not in the top (owner,
// 12-01), and a glowing "Hair in Hackney" line that sat under the name was
// taken out (owner, 2026-12-01).
//
// It was a metallic chrome sheen at first; the owner didn't like it
// (2026-12-01: "more neon, the lines in section as well"), so every edge,
// the name and the section lines are lit tubes, like Neon's sign. They glowed
// in the provider's accent at first; the owner didn't like the colours that
// made (2026-12-01), so they were a fixed silver and lilac, then silver; the
// owner then asked why it was "stuck on purple" and chose for it to follow
// their accent after all (2026-12-02), made vivid by neonHue. They then tried
// the accent's complement, but those colours "don't really correlate or stand
// out" (2026-12-02), so it's back to how it first lit up as neon (#911): the
// accent's own hue, made vivid (chromeGlow).

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle, type ViewStyle } from "react-native";
import { HeroPhoto } from "../HeroPhoto";
import { artistNameParts } from "./ArtistHero";
import { GlowText } from "./NeonHero";
import { blend, withAlpha } from "../../../constants/providerThemes";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";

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
  hue = ((hue * 60) + 360) % 360;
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

/** The lilac of Desktop's chrome (owner, 2026-12-01: fixed rather than the
 *  provider's accent). Chrome follows the accent (chromeGlow). */
export const CHROME_LILAC = "#B7A2EE";
/** The lilac deep enough to read on a pale page, and under white type. */
export const CHROME_LILAC_DEEP = "#7E62CC";

/**
 * Chrome's lit tube and its glow, in the provider's accent made vivid
 * (neonHue), as it first lit up (#911; owner, 2026-12-02): a rose accent glows
 * pink, a brown one amber, a blue one electric blue, and a grey one stays
 * silver-white. On a dark ground the tube is near-white with the colour
 * glowing round it, like Neon's sign; on a pale one a near-white tube would
 * vanish, so the tube is the colour itself.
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

/** The polaroids' tilts and how far the second one drops, for one or two photos. */
const POLAROID_TILTS = [-6, 5] as const;

export function ChromeHero({
  name,
  heroText,
  heroIsDark,
  accent,
  details,
  tick,
  photoUris,
  onOpenPhoto,
  pickedNameStyle,
}: {
  name: string;
  /** The page's accent: the neon is lit in its complement (chromeGlow). */
  accent: string;
  /** What they do as a phrase ("Lashes & brows"), or "". */
  heroText: string;
  heroIsDark: boolean;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Up to two of their chosen photos. */
  photoUris: readonly string[];
  /** Opens a photo full size. Left out in the preview. */
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their Business Name Font for the capitals, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const nameCase = useHeroNameCase();
  const uris = photoUris.slice(0, 2);
  const { lead, script } = artistNameParts(name);
  const caps = letterName(lead, "upper", nameCase);
  const capsSize = caps.length <= 5 ? 72 : caps.length <= 8 ? 54 : 40;
  const { tube, glow } = chromeGlow(accent, heroIsDark);
  const scriptGlow = heroIsDark ? { textShadowColor: glow, textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } } : null;
  return (
    <View style={styles.wrap}>
      {uris.length > 0 ? (
        // Polaroids: white-bordered prints, tilted and overlapping, each with a lit edge.
        <View style={styles.polaroids}>
          {uris.map((uri, index) => (
            <View
              key={uri}
              style={[
                styles.polaroid,
                uris.length === 1 ? styles.polaroidSolo : null,
                index === 1 ? styles.polaroidSecond : null,
                { borderColor: tube, transform: [{ rotate: `${uris.length === 1 ? -3 : POLAROID_TILTS[index]}deg` }] },
                glowShadow(glow, heroIsDark ? 1 : 0.6),
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!onOpenPhoto}
                onPress={() => onOpenPhoto?.(index)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`Photo ${index + 1} of ${uris.length}`}
                style={styles.print}
              >
                <HeroPhoto uri={uri} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.nameBlock} accessible accessibilityRole="header" accessibilityLabel={name}>
        {/* The capitals lit like a neon tube, in their Business Name Font once they pick one.
            The padding gives the glow room: iOS cuts a text shadow off at the
            text's own box, which shows as a square of colour round the name. */}
        <GlowText
          style={withScriptRoom([styles.caps, { fontSize: capsSize, lineHeight: Math.round(capsSize * 1.2) }, pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null])}
          tube={tube}
          glow={glow}
          strength={heroIsDark ? 0.7 : 0.4}
          numberOfLines={1}
          adjustsFontSizeToFit
          dropCap
        >
          {caps}
        </GlowText>
        {script ? (
          <View style={styles.scriptRow}>
            <Text style={withScriptRoom([styles.script, { color: heroText }, scriptGlow])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {letterName(script, "lower", nameCase)}
            </Text>
            {tick}
          </View>
        ) : (
          <View style={styles.tickOnly}>{tick}</View>
        )}
      </View>

      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** Room round glowing text so the glow isn't cut off square, taken back out of the layout. */
const GLOW_ROOM = { paddingHorizontal: 28, paddingVertical: 18, marginHorizontal: -28, marginVertical: -18 } as const;

const styles = StyleSheet.create({
  wrap: { width: "100%", marginBottom: 26 },
  polaroids: { flexDirection: "row", justifyContent: "center", alignItems: "flex-start", marginTop: 10, paddingHorizontal: 18, minHeight: 230 },
  polaroid: { width: 158, backgroundColor: "#FFFFFF", borderWidth: 2, borderRadius: 3, padding: 8, paddingBottom: 30 },
  polaroidSolo: { width: 210 },
  // Tucked over the first one's edge and lower down, like two prints dropped on a table.
  polaroidSecond: { marginLeft: -26, marginTop: 34 },
  print: { width: "100%", aspectRatio: 0.9, overflow: "hidden", backgroundColor: "#EDE8E6" },
  nameBlock: { alignItems: "center", marginTop: 18, paddingHorizontal: 12 },
  caps: { fontFamily: "PlayfairDisplay_700Bold", letterSpacing: 2, textAlign: "center", ...GLOW_ROOM },
  // Allura's loops reach past its letters and RN clips outside the text box:
  // a 1.5× line and room either side, pulled up over the capitals' foot.
  scriptRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: -26, marginLeft: 60, paddingHorizontal: 12 },
  script: { fontFamily: "Allura-Regular", fontSize: 42, lineHeight: 64, paddingHorizontal: 16, flexShrink: 1 },
  tickOnly: { alignItems: "center" },
  // Room either side for the glow and Allura's loops.
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16, paddingHorizontal: 16 },
});
