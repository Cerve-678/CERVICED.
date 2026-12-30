// src/features/providers/heroes/FlourishHero.tsx
//
// The Flourish page style's hero (pageStyles hero 'flourishFrames'), the
// fourth of the stationery mockups the owner picked on 2026-11-30: pen and
// ink with no boxes. The name in a big script with a pen swash under it, what
// they do in widely spaced caps, their area, the usual details, then up to
// three of their chosen photos in fine frames, the middle one taller.
// FlourishSwash is shared with the section headings.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { HeroPhoto } from "../HeroPhoto";
import { withAlpha } from "../../../constants/providerThemes";
import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";
import { NameText } from "./NameText";

/** A pen swash: one long stroke with a small curl near its end. Decoration only. */
export function FlourishSwash({ width, color, strokeWidth = 1.3 }: { width: number; color: string; strokeWidth?: number }) {
  return (
    <Svg width={width} height={width * 0.12} viewBox="0 0 250 30" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M4 20C60 4 120 30 170 14s62-10 76 2" stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" />
      <Path d="M150 18c10-8 22-10 30-4" stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** Each frame's size by how many photos there are: three set the middle one taller. */
function frameSizes(count: number): { width: number; height: number }[] {
  if (count >= 3) return [{ width: 92, height: 132 }, { width: 112, height: 166 }, { width: 92, height: 132 }];
  if (count === 2) return [{ width: 120, height: 166 }, { width: 120, height: 166 }];
  return count === 1 ? [{ width: 132, height: 184 }] : [];
}

export function FlourishHero({
  name,
  kicker,
  location,
  heroText,
  heroSub,
  shadow,
  details,
  tick,
  photoUris,
  onOpenPhoto,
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
  /** Up to three of their chosen photos. */
  photoUris: readonly string[];
  /** Opens a photo full size. Left out in the preview. */
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their Business Name Font for the name, on Custom's Flourish top once they pick one. */
  pickedNameStyle?: TextStyle | null;
}) {
  const uris = photoUris.slice(0, 3);
  const sizes = frameSizes(uris.length);
  return (
    <View style={styles.wrap}>
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        <NameText style={withScriptRoom([styles.name, pickedNameStyle, { color: heroText }, shadow])} numberOfLines={nameLines(name, 2)} adjustsFontSizeToFit minimumFontScale={0.5}>
          {name}
        </NameText>
        {tick}
      </View>
      <View style={styles.swash}>
        <FlourishSwash width={230} color={heroText} />
      </View>
      {kicker ? <Text style={[styles.kicker, { color: heroText }, shadow]} numberOfLines={2}>{kicker}</Text> : null}
      {location ? <Text style={[styles.location, { color: heroSub }, shadow]} numberOfLines={2}>{location.toUpperCase()}</Text> : null}
      <View style={styles.details}>{details}</View>
      {uris.length > 0 ? (
        <View style={styles.frames}>
          {uris.map((uri, index) => (
            <TouchableOpacity
              key={uri}
              activeOpacity={0.85}
              disabled={!onOpenPhoto}
              onPress={() => onOpenPhoto?.(index)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Photo ${index + 1} of ${uris.length}`}
              style={[styles.frame, sizes[index], { borderColor: withAlpha(heroText, 0.5) }]}
            >
              <View style={styles.photo}>
                <HeroPhoto uri={uri} />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", marginTop: 4, marginBottom: 30, paddingHorizontal: 16 },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, maxWidth: "100%" },
  // Great Vibes' loops reach well past its letters, and RN clips whatever
  // falls outside the text box: a 1.5× line and room either side.
  name: { fontFamily: "GreatVibes_400Regular", fontSize: 68, lineHeight: 102, textAlign: "center", paddingHorizontal: 20, flexShrink: 1 },
  swash: { marginTop: -18 },
  kicker: { fontFamily: "JosefinSans_600SemiBold", fontSize: 11, lineHeight: 16, letterSpacing: 5, textAlign: "center", marginTop: 14 },
  location: { fontFamily: "JosefinSans_400Regular", fontSize: 10, lineHeight: 15, letterSpacing: 2.6, textAlign: "center", marginTop: 6 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
  // Feet level, so the taller middle frame rises above the other two.
  frames: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 10, marginTop: 24 },
  frame: { borderWidth: 1, padding: 5 },
  photo: { flex: 1, overflow: "hidden" },
});
