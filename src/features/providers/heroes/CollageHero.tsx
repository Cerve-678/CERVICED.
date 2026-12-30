// src/features/providers/heroes/CollageHero.tsx
//
// The Collage page style's top (pageStyles hero 'mosaicTop'), from the
// nikahairlab booking page the owner sent on 2026-12-01. Up to four chosen
// photos tiled edge to edge (two small ones stacked on the left, two tall ones
// beside them), darkened towards the foot, with the whole name in thin,
// very widely spaced capitals over them and what they do and where in small
// heavy capitals under it ("LASHES & BROWS · HACKNEY"; owner, 12-01: no "in").
// Under the photos the stars and the rest sit on one line with the logo on
// the right (owner, 12-01).

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { HeroPhoto } from "../HeroPhoto";
import { blend } from "../../../constants/providerThemes";
import { tr } from "../../../i18n";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";

/** The mosaic's height. */
export const COLLAGE_MOSAIC_HEIGHT = 330;

/** One tile of the mosaic, as fractions of the mosaic's width and height. */
interface MosaicTile {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The tiles for this many photos: four make the nikahairlab mosaic, fewer stand side by side. */
export function collageTiles(count: number): MosaicTile[] {
  if (count >= 4) {
    // Two small ones stacked on the left (a third of the width), two tall ones beside them.
    const side = 1 / 3.3;
    const tall = (1 - side) / 2;
    return [
      { left: 0, top: 0, width: side, height: 0.5 },
      { left: side, top: 0, width: tall, height: 1 },
      { left: side + tall, top: 0, width: tall, height: 1 },
      { left: 0, top: 0.5, width: side, height: 0.5 },
    ];
  }
  const n = Math.max(1, count);
  return Array.from({ length: n }, (_, index) => ({ left: index / n, top: 0, width: 1 / n, height: 1 }));
}

/** "Lashes & brows · Hackney, London": what they do, then where, for the line under the name. */
export function collageTagline(phrase: string, location: string): string {
  const place = location.trim();
  return [phrase, place].filter(Boolean).join("  ·  ");
}

export function CollageHero({
  name,
  phrase,
  location,
  accent,
  photoUris,
  onOpenPhoto,
  pickedNameStyle,
  pickedNameScript = false,
  renderLogo,
  tick,
  details,
  photosOff = false,
}: {
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  accent: string;
  /** Up to four of their chosen photos. */
  photoUris: readonly string[];
  /** Opens a photo full size. Left out in the preview. */
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their Business Name Font, once they pick one. */
  pickedNameStyle: TextStyle | null;
  /** The picked font is a handwritten script: the name as they wrote it, at
   *  the script's own size and without the spaced capitals. */
  pickedNameScript?: boolean;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** Branding → Your Photos switched off: one block of the deep accent under the name, not four empty tiles. */
  photosOff?: boolean;
}) {
  const nameCase = useHeroNameCase();
  const uris = photosOff ? [] : photoUris.slice(0, 4);
  // Without photos the tiles are shades of the accent, deep enough for white type.
  const tiles = collageTiles(photosOff ? 1 : uris.length || 4);
  const tints = [0.45, 0.6, 0.52, 0.68].map(amount => blend(accent, "#000000", amount));
  const nameSize = name.length <= 10 ? 30 : name.length <= 16 ? 25 : 21;
  const tagline = collageTagline(phrase, location).toUpperCase();
  return (
    <View style={styles.wrap}>
      <View style={styles.mosaic}>
        {tiles.map((tile, index) => {
          const uri = uris[index];
          return (
            <TouchableOpacity
              key={uri ?? `tile-${index}`}
              activeOpacity={0.9}
              disabled={!uri || !onOpenPhoto}
              onPress={() => onOpenPhoto?.(index)}
              accessibilityRole={uri && onOpenPhoto ? "imagebutton" : undefined}
              accessibilityLabel={uri ? tr("discover.page.featuredWork", { name }) : undefined}
              style={[
                styles.tile,
                {
                  left: `${tile.left * 100}%`,
                  top: `${tile.top * 100}%`,
                  width: `${tile.width * 100}%`,
                  height: `${tile.height * 100}%`,
                },
              ]}
            >
              <View style={[styles.tileInner, { backgroundColor: tints[index % tints.length] }]}>
                {uri ? <HeroPhoto uri={uri} /> : null}
              </View>
            </TouchableOpacity>
          );
        })}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0.28)", "rgba(0,0,0,0)", "rgba(0,0,0,0)", "rgba(0,0,0,0.62)"]}
          locations={[0, 0.3, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.nameWrap} pointerEvents="none" accessible accessibilityRole="header" accessibilityLabel={name}>
          <Text
            style={
              pickedNameStyle && pickedNameScript
                ? withScriptRoom([styles.name, styles.scriptName, pickedNameStyle])
                : [styles.name, { fontSize: nameSize, lineHeight: Math.round(nameSize * 1.3), letterSpacing: nameSize * 0.34 }, pickedNameStyle && { fontFamily: pickedNameStyle.fontFamily }]
            }
            numberOfLines={nameLines(name, 2)}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {pickedNameStyle && pickedNameScript ? name : letterName(name, "upper", nameCase)}
          </Text>
          {tagline ? <Text style={styles.tagline} numberOfLines={2}>{tagline}</Text> : null}
        </View>
      </View>
      <View style={styles.foot}>
        <View style={styles.footDetails}>{details}</View>
        <View style={[styles.tickRow, styles.logoRaised]}>{tick}{renderLogo(52)}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingBottom: 22 },
  mosaic: { height: COLLAGE_MOSAIC_HEIGHT, position: "relative", overflow: "hidden", backgroundColor: "#000000" },
  // A 1pt gap round every tile shows the black behind as the mosaic's thin seams.
  tile: { position: "absolute", padding: 1 },
  tileInner: { flex: 1, overflow: "hidden" },
  nameWrap: { position: "absolute", left: 14, right: 14, bottom: 22, alignItems: "center" },
  // The spacing also trails the last letter, so it's padded back on the left to stay centred.
  name: { fontFamily: "Jost-Light", color: "#FFFFFF", textAlign: "center", paddingLeft: 8 },
  // A script's loops reach past its letters: room either side so a phone doesn't crop them.
  scriptName: { paddingHorizontal: 14 },
  tagline: { fontFamily: "Archivo-ExtraBold", fontSize: 10, lineHeight: 14, letterSpacing: 0.3, color: "#FFFFFF", textAlign: "center", marginTop: 4 },
  // The details on the left, the logo on the right, on one line.
  foot: { flexDirection: "row", alignItems: "center", marginTop: 16, paddingHorizontal: 16, gap: 12 },
  footDetails: { flex: 1, minWidth: 0, alignItems: "flex-start", gap: 8 },
  tickRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  // The logo sits level with the top of the stars rather than the middle of the details (owner, 12-01: "slightly up").
  logoRaised: { alignSelf: "flex-start", marginTop: -6 },
});
