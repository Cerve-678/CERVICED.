// src/features/providers/heroes/BentoHero.tsx
//
// The Bento page style (pageStyles hero 'bentoTop', cards 'bento'), built
// from the black rounded info boxes on the nikahairlab booking page the owner
// sent on 2026-12-01, made into the whole page: a grid of rounded tiles of
// different sizes in the page's ink, a paper tone and the accent. The top
// is a photo standing two tiles tall beside the name, their area on the
// accent, their rating, a second photo, and the usual details in a wide tile.
// The sections below are tiles too (BENTO_TILES), the services and portfolio
// sitting straight on the page as tiles of their own.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import { HeroPhoto } from "../HeroPhoto";
import { blend, isDarkColor } from "../../../constants/providerThemes";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { tr } from "../../../i18n";

/** The tile a section sits on: straight on the page, the contrast tile, the
 *  paper tile or the accent tile. */
export type BentoTile = "page" | "contrast" | "paper" | "accent";

/** Each section's tile, so neighbours take turns (About in the ink, Policies
 *  on paper, Reviews in the accent…). Services and the portfolio are tiles
 *  themselves, so they sit on the page. */
export const BENTO_TILES: Record<PageSectionKey, BentoTile> = {
  about: "contrast",
  policies: "paper",
  services: "page",
  policyPages: "page",
  reviews: "accent",
  contact: "paper",
  hours: "contrast",
  portfolio: "page",
  info: "paper",
  specialities: "contrast",
  keyInfo: "contrast",
  faq: "contrast",
  aftercare: "paper",
  custom: "paper",
  disclaimer: "contrast",
};

/** The paper tile: white on a pale page, a lifted shade on a dark one, so it
 *  reads in the page's own ink either way (the services' tiles). */
export function bentoPaper(sheet: string): string {
  if (isDarkColor(sheet)) return blend(sheet, "#FFFFFF", 0.09);
  // A page that is already white gets a faint grey instead.
  return sheet.toUpperCase() === "#FFFFFF" ? "#F3F1EE" : "#FFFFFF";
}

/** The contrast tile: near black on a pale page, a warm white on a dark one. */
export function bentoContrast(sheet: string): string {
  return isDarkColor(sheet) ? "#F2EFEB" : "#141012";
}

/** A tile's colour on this page. */
export function bentoTileColour(tile: BentoTile, accent: string, sheet: string): string {
  switch (tile) {
    case "contrast": return bentoContrast(sheet);
    case "paper": return bentoPaper(sheet);
    case "accent": return accent;
    default: return sheet;
  }
}

/** A section's tile colour (the page's colour when it sits straight on the page). */
export function bentoBand(accent: string, sheet: string, section: PageSectionKey): string {
  return bentoTileColour(BENTO_TILES[section], accent, sheet);
}

/** Text that reads on a tile. */
function tileInk(colour: string): { text: string; sub: string } {
  return isDarkColor(colour)
    ? { text: "#FFFFFF", sub: "rgba(255,255,255,0.72)" }
    : { text: "#141012", sub: "rgba(20,16,18,0.66)" };
}

export function BentoHero({
  name,
  phrase,
  location,
  accent,
  sheetColour,
  rating,
  photoUris,
  onOpenPhoto,
  pickedNameStyle,
  renderLogo,
  tick,
  details,
}: {
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  accent: string;
  /** The content sheet's colour: the tiles are worked out from it, as the sections' are. */
  sheetColour: string;
  /** Their average rating ("4.9"), or null with no reviews: then the second photo takes the row. */
  rating: string | null;
  /** Up to two of their chosen photos. */
  photoUris: readonly string[];
  /** Opens a photo full size. Left out in the preview. */
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their Business Name Font, once they pick one. */
  pickedNameStyle: TextStyle | null;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const contrast = bentoContrast(sheetColour);
  const paper = bentoPaper(sheetColour);
  const onContrast = tileInk(contrast);
  const onAccent = tileInk(accent);
  const onPaper = tileInk(paper);
  const area = location.split(",")[0]?.trim() ?? "";
  const nameSize = name.length <= 10 ? 30 : name.length <= 16 ? 24 : 20;
  const photo = (index: number, style: object) => {
    const uri = photoUris[index];
    return (
      <TouchableOpacity
        activeOpacity={0.9}
        disabled={!uri || !onOpenPhoto}
        onPress={() => onOpenPhoto?.(index)}
        accessibilityRole={uri && onOpenPhoto ? "imagebutton" : undefined}
        accessibilityLabel={uri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={[styles.tile, styles.photoTile, { backgroundColor: blend(accent, sheetColour, index === 0 ? 0.35 : 0.6) }, style]}
      >
        {uri ? <HeroPhoto uri={uri} /> : null}
      </TouchableOpacity>
    );
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {photo(0, styles.tallPhoto)}
        <View style={styles.column}>
          <View style={[styles.tile, styles.nameTile, { backgroundColor: contrast }]} accessible accessibilityRole="header" accessibilityLabel={name}>
            <View style={styles.logoCorner}>{renderLogo(34)}</View>
            <Text
              style={[styles.name, { color: onContrast.text, fontSize: nameSize, lineHeight: Math.round(nameSize * 1.02) }, pickedNameStyle && { fontFamily: pickedNameStyle.fontFamily }]}
              numberOfLines={3}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
            >
              {name.toUpperCase()}
            </Text>
            {phrase ? <Text style={[styles.label, styles.labelUnder, { color: onContrast.sub }]} numberOfLines={2}>{phrase.toUpperCase()}</Text> : null}
            {tick ? <View style={styles.tick}>{tick}</View> : null}
          </View>
          {area ? (
            <View style={[styles.tile, styles.areaTile, { backgroundColor: accent }]}>
              <Text style={[styles.label, { color: onAccent.sub }]}>{tr("discover.page.findUsIn").toUpperCase()}</Text>
              <Text style={[styles.value, { color: onAccent.text }]} numberOfLines={2}>{area}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.row}>
        {rating ? (
          <View style={[styles.tile, styles.halfTile, { backgroundColor: paper }]}>
            <Text style={[styles.label, { color: onPaper.sub }]}>{tr("discover.page.rated").toUpperCase()}</Text>
            <Text style={[styles.rating, { color: onPaper.text }]}>{rating} ★</Text>
          </View>
        ) : null}
        {photo(1, rating ? styles.halfTile : styles.wideTile)}
      </View>
      {/* The details are drawn in the top's own ink, so they sit on the top rather than a tile. */}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const GAP = 8;

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingHorizontal: 10, paddingBottom: 18, gap: GAP },
  row: { flexDirection: "row", gap: GAP },
  column: { flex: 1, gap: GAP },
  tile: { borderRadius: 22, overflow: "hidden" },
  photoTile: { flex: 1 },
  tallPhoto: { minHeight: 264 },
  nameTile: { flex: 1, padding: 14, paddingTop: 16, justifyContent: "flex-start" },
  logoCorner: { position: "absolute", top: 10, right: 10 },
  name: { fontFamily: "Archivo-ExtraBold", letterSpacing: -0.3, marginTop: 30 },
  label: { fontFamily: "Jost-Light", fontSize: 10, lineHeight: 14, letterSpacing: 2 },
  labelUnder: { marginTop: 8 },
  tick: { marginTop: 6 },
  areaTile: { padding: 14, minHeight: 96, justifyContent: "flex-end" },
  value: { fontFamily: "Archivo-ExtraBold", fontSize: 16, lineHeight: 19, marginTop: 4 },
  halfTile: { flex: 1, minHeight: 116, padding: 14, justifyContent: "flex-end" },
  wideTile: { flex: 1, minHeight: 150 },
  rating: { fontFamily: "Archivo-ExtraBold", fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  details: { paddingTop: 8, paddingHorizontal: 6, alignItems: "center", gap: 8 },
});
