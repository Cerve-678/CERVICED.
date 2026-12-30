// Neon's top (owner's pick from the 2026-11-22 "range of branding
// templates" canvas): a dark wall with the name lit up as a neon script sign,
// a glowing tube under it and what they do in thin spaced caps.
//
// The wall is the whole top of the page, so it reaches up behind the status
// bar and back button (the hero sits under the profile's 100pt top padding),
// and heroIsDarkForStyle inks everything round it white. Their accent is the
// glow. The wall takes their Branding colour, always deepened to night, and
// the name takes their Business Name Font when they've picked one (owner,
// 2026-11-23: "allow for background colour change but still dark", "allow
// for header font change").

import React from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";

import { blend, isDarkColor } from "../../../constants/providerThemes";
import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";
import { NameText } from "./NameText";

/** How far the wall reaches up behind the profile's top padding. */
const WALL_REACH = 140;

/** How far the wall runs on down behind the page sheet, so the dark fills the
 *  gaps at the sheet's rounded top corners (36pt) instead of the page colour
 *  showing through them (owner, 11-23). The sheet draws over the rest. */
const WALL_TAIL = 40;

/** The wall: their backdrop colour, deepened until it reads as night. */
export function neonWallColour(heroColour: string): string {
  return blend(heroColour, "#000000", isDarkColor(heroColour) ? 0.55 : 0.82);
}

/** The lit tube colour and the glow round it, from their accent. */
export function neonColours(accent: string): { tube: string; glow: string } {
  return { tube: blend(accent, "#FFFFFF", 0.82), glow: blend(accent, "#FFFFFF", 0.2) };
}

/**
 * Text that glows like a lit tube. iOS draws one blurred shadow per Text, too
 * faint for a sign on its own (owner, 2026-11-23: "it isn't glowing that
 * much"), so two copies in the glow colour with wide shadows sit behind the
 * crisp one. Android draws the crisp copy and its own shadow.
 *
 * A phone only draws a text shadow inside the Text's own box, so a wide halo
 * in a tight box was cut off in straight lines: a square outline round the
 * glow (owner, 2026-12-02, on Artist). Each halo copy is grown by room for
 * its blur on every side and moved back by the same, so the letters sit
 * exactly over the crisp copy and the glow fades out before the edge.
 */
export function GlowText({
  children,
  style,
  tube,
  glow,
  strength = 1,
  halos = [34, 16],
  numberOfLines,
  adjustsFontSizeToFit,
  dropCap = false,
}: {
  children: string;
  style: StyleProp<TextStyle>;
  tube: string;
  /** The business name (not a heading): takes the drop cap when it's picked. */
  dropCap?: boolean;
  glow: string;
  /** Scales the halo: 1 for the sign, less for headings. */
  strength?: number;
  /** The halo layers' blur radii, widest first: more layers glow brighter. */
  halos?: number[];
  numberOfLines?: number;
  /** Shrinks the words, and their glow with them, to fit their lines. */
  adjustsFontSizeToFit?: boolean;
}) {
  const flat = StyleSheet.flatten(style) ?? {};
  const basePad = (side: unknown, axis: unknown): number =>
    typeof side === "number" ? side : typeof axis === "number" ? axis : typeof flat.padding === "number" ? flat.padding : 0;
  const layer = (radius: number) => {
    const blur = radius * strength;
    // Room for the whole blur, so it fades out before the box clips it.
    const room = Math.ceil(blur * 1.5) + 2;
    return (
      <NameText dropCap={dropCap}
        key={radius}
        style={[
          style,
          styles.glowLayer,
          {
            color: glow,
            textShadowColor: glow,
            textShadowRadius: blur,
            top: -room,
            left: -room,
            right: -room,
            paddingTop: basePad(flat.paddingTop, flat.paddingVertical) + room,
            paddingBottom: basePad(flat.paddingBottom, flat.paddingVertical) + room,
            paddingLeft: basePad(flat.paddingLeft ?? flat.paddingStart, flat.paddingHorizontal) + room,
            paddingRight: basePad(flat.paddingRight ?? flat.paddingEnd, flat.paddingHorizontal) + room,
          },
        ]}
        numberOfLines={numberOfLines}
        adjustsFontSizeToFit={adjustsFontSizeToFit}
        accessible={false}
        importantForAccessibility="no"
      >
        {children}
      </NameText>
    );
  };
  return (
    <View style={styles.glowStack}>
      {halos.map(layer)}
      <NameText dropCap={dropCap} style={[style, { color: tube, textShadowColor: glow, textShadowRadius: 7 * strength, textShadowOffset: { width: 0, height: 0 } }]} numberOfLines={numberOfLines} adjustsFontSizeToFit={adjustsFontSizeToFit}>
        {children}
      </NameText>
    </View>
  );
}

export function NeonHero({
  name,
  kicker,
  accent,
  heroColour,
  pickedNameStyle,
  renderLogo,
  tick,
  meta,
  details,
}: {
  name: string;
  kicker: string;
  accent: string;
  /** Their Branding backdrop colour; the wall is it, deepened. */
  heroColour: string;
  /** Their Business Name Font at the sign's size, or null for the neon script. */
  pickedNameStyle: TextStyle | null;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  meta: React.ReactNode;
  details: React.ReactNode;
}) {
  const { tube, glow } = neonColours(accent);
  const wall = neonWallColour(heroColour);
  const brick = blend(wall, "#FFFFFF", 0.06);
  return (
    <View style={styles.wrap}>
      <View style={[styles.wall, { backgroundColor: wall }]} pointerEvents="none">
        {Array.from({ length: 24 }, (_, row) => (
          <View key={row} style={[styles.brick, { borderBottomColor: brick }]} />
        ))}
      </View>
      {renderLogo(52)}
      <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.nameRow}>
        <GlowText style={withScriptRoom([styles.name, pickedNameStyle, styles.nameRoom])} tube={tube} glow={glow} numberOfLines={nameLines(name, 2)} adjustsFontSizeToFit dropCap>
          {name}
        </GlowText>
        {tick}
      </View>
      <View style={[styles.tube, { backgroundColor: tube, shadowColor: glow }]} />
      {kicker ? <Text style={styles.kicker} numberOfLines={1}>{kicker.toUpperCase()}</Text> : null}
      <View style={styles.foot}>{meta}{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingHorizontal: 14, paddingTop: 14, paddingBottom: 30 },
  wall: {
    position: "absolute",
    top: -WALL_REACH,
    left: 0,
    right: 0,
    bottom: -WALL_TAIL,
    overflow: "hidden",
  },
  brick: { height: 26, borderBottomWidth: 1 },
  nameRow: { alignItems: "center", marginTop: 10, maxWidth: "100%" },
  // Ms Madi's loops and tails reach well outside its letters, so the line is
  // tall and the text has room either side (owner, 2026-11-23: it was cut off).
  name: {
    fontFamily: "MsMadi-Regular",
    fontSize: 62,
    lineHeight: 96,
    textAlign: "center",
    textShadowOffset: { width: 0, height: 0 },
  },
  nameRoom: { paddingHorizontal: 18, paddingVertical: 6, includeFontPadding: false },
  // overflow visible: on the web a one-line Text clips to its box, which cut
  // the halo off square round a swashy script ("Meet"). The halos are only
  // decoration, so nothing of theirs needs clipping.
  // Beside a tick, a long name gives way rather than pushing past the page.
  glowStack: { flexShrink: 1 },
  glowLayer: { position: "absolute", left: 0, right: 0, top: 0, overflow: "visible", textShadowOffset: { width: 0, height: 0 } },
  tube: {
    width: 130,
    height: 2.5,
    borderRadius: 2,
    marginTop: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 9,
  },
  kicker: {
    color: "#FFFFFF",
    fontFamily: "Jost-Light",
    fontSize: 13,
    letterSpacing: 6,
    marginTop: 14,
    textAlign: "center",
  },
  foot: { alignItems: "center", marginTop: 12 },
});
