// src/features/providers/heroes/BentoHero.tsx
//
// The Bento page style, after the Madison Glow studio site the owner sent on
// 2026-12-09 (round two, 7.jpg). A plain page with no content area
// (barePage). The top (hero 'bentoTop'): their photo across the page with a
// pill of section links floating over it, what they do and where in small
// heavy capitals, and the name in tall condensed capitals of their colour
// along its foot. Section titles (heading 'bentoCaps') are big condensed
// capitals in their colour. Services (serviceLayout 'bentoMenu', drawn by
// ProviderPageServices) are a bento box: one tall outlined tile for the full
// menu beside four tiles of their colour that meet at a pinched corner;
// picking a tile opens that service in full under the box. Policies
// (policies 'bentoTiles') are outlined tiles mixed in with a soft glow and a
// heart.

import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { HeroPhoto } from "../HeroPhoto";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";

/** The ink the mockup sets on light pages and on its tiles. */
const BENTO_INK = "#1A1617";

/**
 * Bento's colours on a page: the tiles are their colour with ink that reads
 * on it, the outlines and Book are the page's ink on a light page and their
 * colour on a dark one, and the titles are their colour moved until it reads
 * on the page.
 */
export function bentoColours(accent: string, page: string): {
  tile: string;
  tileInk: string;
  line: string;
  button: string;
  buttonInk: string;
  title: string;
  soft: string;
} {
  const dark = isDarkColor(page);
  const tileInk = isDarkColor(accent) ? "#FFFFFF" : BENTO_INK;
  const ink = dark ? "#FFFFFF" : BENTO_INK;
  return {
    tile: accent,
    tileInk,
    line: dark ? accentOnSheet(accent, page, 3) : ink,
    button: dark ? accentOnSheet(accent, page, 3) : ink,
    buttonInk: dark ? (isDarkColor(accentOnSheet(accent, page, 3)) ? "#FFFFFF" : BENTO_INK) : accentOnSheet(accent, BENTO_INK, 4.5),
    title: accentOnSheet(accent, page, 3),
    soft: dark ? withAlpha(accentOnSheet(accent, page, 4.5), 0.85) : blend(BENTO_INK, page, 0.32),
  };
}

/** "LASHES." / "BROWS." / "HACKNEY, LONDON.": what they do and where, a line each. */
export function bentoTagLines(kicker: string, location: string): string[] {
  const parts = kicker.split("·").map(part => part.trim()).filter(Boolean).slice(0, 3);
  const place = location.trim();
  return [...parts, ...(place ? [place] : [])].map(part => `${part.toUpperCase().replace(/\.$/, "")}.`);
}

/**
 * The name on one line, or two as even as they can be ("HALO LASH" /
 * "& BROW"), with the size that fits the longer line in `width`.
 */
export function bentoNameLines(caps: string, width: number): { lines: string[]; size: number } {
  const words = caps.trim().split(/\s+/).filter(Boolean);
  // Anton's capitals run about 0.46 of the size wide.
  const fit = (line: string) => Math.floor(width / (Math.max(1, line.length) * 0.46));
  const one = words.join(" ");
  if (words.length < 2 || fit(one) >= 52) return { lines: [one], size: Math.max(34, Math.min(72, fit(one))) };
  let best = { lines: [one], longest: one.length };
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const longest = Math.max(lines[0]!.length, lines[1]!.length);
    if (longest < best.longest) best = { lines, longest };
  }
  return { lines: best.lines, size: Math.max(34, Math.min(72, fit(best.lines.reduce((a, b) => (a.length >= b.length ? a : b))))) };
}

/** The sections the floating pill links to in Branding's preview, where there's no page to jump to. */
const PREVIEW_TABS: readonly PageSectionKey[] = ["services", "policies", "reviews"];

/** How tall the photo is. */
const PHOTO_HEIGHT = 300;

export function BentoHero({
  name,
  kicker,
  location,
  accent,
  photoUri,
  onOpenPhoto,
  tabs,
  onBookNow,
  tick,
  details,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  accent: string;
  /** Their one chosen photo. */
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  /** The pill's links: each section and its jump; left out in the preview. */
  tabs?: readonly { key: PageSectionKey; onPress: () => void }[] | undefined;
  /** Jumps to Services; left out on a link-only page, and then there's no Book. */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = React.useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  // Their colour over the photo's dark foot: lifted until it reads there.
  const onPhoto = accentOnSheet(accent, "#2A2224", 3);
  // The pill's links are small: they read at 4.5 on the pill over the photo.
  const onPill = accentOnSheet(accent, "#3A3032", 4.5);
  const shown = tabs ?? PREVIEW_TABS.map(key => ({ key, onPress: undefined }));
  const lines = bentoTagLines(kicker, location);
  // Anton's capitals are about 0.45 of the size wide; the name fills the width on up to two lines.
  const caps = letterName(name, "upper", nameCase);
  const { lines: nameLines, size } = bentoNameLines(caps, Math.max(0, width - 36));
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <TouchableOpacity
        activeOpacity={0.95}
        disabled={!onOpenPhoto}
        onPress={onOpenPhoto}
        accessibilityRole={photoUri && onOpenPhoto ? "imagebutton" : undefined}
        accessibilityLabel={photoUri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={styles.stage}
      >
        {photoUri ? (
          <HeroPhoto uri={photoUri} />
        ) : (
          <LinearGradient
            colors={[blend(accent, "#3A2E2E", 0.55), blend(accent, "#241C1D", 0.72), "#1E1819"]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}
        {/* A dark foot, so the name in their colour reads on any photo. */}
        <LinearGradient
          colors={["rgba(20,16,17,0)", "rgba(20,16,17,0.18)", "rgba(20,16,17,0.62)"]}
          locations={[0, 0.45, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </TouchableOpacity>
      <View style={styles.bar}>
        <View style={styles.barLinks}>
          {shown.map(({ key, onPress }) => (
            <TouchableOpacity
              key={key}
              disabled={!onPress}
              onPress={onPress}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              accessibilityRole="link"
              accessibilityLabel={tr("discover.page.goToA11y", { name: PAGE_SECTION_TITLES[key] })}
            >
              <Text style={[styles.barLink, { color: onPill }]}>{PAGE_SECTION_TITLES[key].toLowerCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {onBookNow ? (
          <TouchableOpacity onPress={onBookNow} activeOpacity={0.85} accessibilityRole="button" style={[styles.barBook, { backgroundColor: onPhoto }]}>
            <Text style={[styles.barBookText, { color: isDarkColor(onPhoto) ? "#FFFFFF" : BENTO_INK }]}>{tr("discover.page.book")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.foot} pointerEvents="box-none">
        {lines.length > 0 ? (
          <Text style={[styles.tagLines, { color: onPhoto }]} numberOfLines={4}>{lines.join("\n")}</Text>
        ) : null}
        <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
          {width > 0 ? (
            <Text
              style={[styles.name, { color: onPhoto, fontSize: size, lineHeight: Math.round(size * 1.06), marginBottom: -Math.round(size * 0.1) }]}
              numberOfLines={2}
            >
              {nameLines.join("\n")}
            </Text>
          ) : null}
          {tick ? <View style={styles.tick}>{tick}</View> : null}
        </View>
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/**
 * Bento's About, after the studio site's intro: their words in small heavy
 * capitals over a block of their colour that jumps to the services, their
 * photo beside it. No title above.
 */
export function BentoAbout({
  uri,
  name,
  accent,
  onBook,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  accent: string;
  /** Jumps to Services; left out on a link-only page, and then there's no block. */
  onBook?: (() => void) | undefined;
  children: React.ReactNode;
}) {
  const ink = isDarkColor(accent) ? "#FFFFFF" : BENTO_INK;
  return (
    <View style={styles.aboutRow}>
      <View style={styles.aboutText}>
        {children}
        {onBook ? (
          <TouchableOpacity onPress={onBook} activeOpacity={0.85} accessibilityRole="button" style={[styles.aboutBook, { backgroundColor: accent }]}>
            <Text style={[styles.aboutBookText, { color: ink }]}>{tr("discover.page.bentoBookTreatment")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {uri ? (
        <Image source={{ uri }} style={styles.aboutPhoto} fadeDuration={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
      ) : null}
    </View>
  );
}

/** A section's title as Bento sets it: big condensed capitals in their colour, on the left. */
export function BentoTitle({ title, colour }: { title: string; colour: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={[styles.title, { color: colour }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
        {title.toUpperCase()}
      </Text>
    </View>
  );
}

/** A four-pointed star, drawn in the page colour where the four tiles meet. */
export function BentoPinch({ colour, size = 22 }: { colour: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={colour} />
    </Svg>
  );
}

/** A service's name as the tiles set it: lowercase, as on the studio site. */
export function treatmentWords(treatment: string): string {
  return treatment.toLowerCase();
}

/** The tile heights, as in the mockup. */
export const BENTO_TILE_HEIGHT = 104;
export const BENTO_GAP = 4;

export interface BentoTileService {
  id: number;
  name: string;
  price: string;
}

/**
 * The bento box: the tall outlined tile on the left for the full menu, their
 * first four services in a two-by-two of their colour beside it (any more in
 * rows of three under), each a "1/" number, the name underlined and the price.
 */
export function BentoBox({
  services,
  pickedId,
  onPick,
  menuLabel,
  onMenu,
  accent,
  page,
}: {
  services: readonly BentoTileService[];
  pickedId: number | null;
  onPick: (id: number) => void;
  /** The tall tile's words: "See the full menu", or how many there are. */
  menuLabel: string;
  onMenu?: (() => void) | undefined;
  accent: string;
  page: string;
}) {
  const [width, setWidth] = React.useState(0);
  const colours = bentoColours(accent, page);
  const column = width > 0 ? (width - BENTO_GAP * 2) / 3 : 0;
  const box = services.slice(0, 4);
  // Two rows of tiles beside the tall one, or one when there are only two.
  const rows = box.length > 2 ? 2 : 1;
  const rest = services.slice(4);
  const tile = (service: BentoTileService, index: number, tileWidth: number) => {
    const picked = service.id === pickedId;
    return (
      <TouchableOpacity
        key={service.id}
        activeOpacity={0.85}
        disabled={!service.name}
        onPress={() => onPick(service.id)}
        accessibilityRole="button"
        accessibilityState={{ selected: picked }}
        accessibilityLabel={service.name ? `${service.name}, £${service.price}` : undefined}
        style={[
          styles.tile,
          { width: tileWidth, backgroundColor: colours.tile },
          picked && { borderColor: colours.line, borderWidth: 1.5 },
        ]}
      >
        <Text style={[styles.tileNumber, { color: colours.tileInk }]}>{`${index + 1}/`}</Text>
        {service.name ? (
          <>
            <Text style={[styles.tileName, { color: colours.tileInk, textDecorationColor: colours.tileInk }]} numberOfLines={3}>
              {/* The service's name, lowercase as on the studio site (not their name). */}
              {treatmentWords(service.name)}
            </Text>
            {service.price ? <Text style={[styles.tilePrice, { color: colours.tileInk }]}>{`£${service.price}`}</Text> : null}
          </>
        ) : (
          // Branding's preview: the look, with bars where their services go.
          <>
            <View style={[styles.tileBar, { backgroundColor: withAlpha(colours.tileInk, 0.55), width: "80%" }]} />
            <View style={[styles.tileBar, { backgroundColor: withAlpha(colours.tileInk, 0.3), width: "45%" }]} />
          </>
        )}
      </TouchableOpacity>
    );
  };
  return (
    <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width > 0 ? (
        <>
          <View style={styles.boxRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={!onMenu}
              onPress={onMenu}
              accessibilityRole={onMenu ? "button" : undefined}
              style={[styles.menuTile, { width: column, borderColor: colours.line, height: BENTO_TILE_HEIGHT * rows + BENTO_GAP * (rows - 1) }]}
            >
              <Text style={[styles.menuText, { color: colours.line === BENTO_INK ? BENTO_INK : colours.title }]} numberOfLines={4}>
                {menuLabel.toUpperCase()}
              </Text>
              {onMenu ? <Text style={[styles.menuArrow, { color: colours.line === BENTO_INK ? BENTO_INK : colours.title }]}>›</Text> : null}
            </TouchableOpacity>
            <View style={[styles.quad, { width: column * 2 + BENTO_GAP }]}>
              {box.map((service, index) => tile(service, index, column))}
              {box.length === 4 ? (
                <View style={[styles.pinch, { left: column - 11 + BENTO_GAP / 2, top: BENTO_TILE_HEIGHT - 11 + BENTO_GAP / 2 }]} pointerEvents="none">
                  <BentoPinch colour={page} />
                </View>
              ) : null}
            </View>
          </View>
          {rest.length > 0 ? (
            <View style={[styles.quad, styles.restRow]}>
              {rest.map((service, index) => tile(service, index + 4, column))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** The soft glow tile Bento mixes in with its policies. */
export function BentoGlow({ accent }: { accent: string }) {
  return (
    <View style={styles.glow} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="bentoGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={blend(accent, "#FFFFFF", 0.65)} stopOpacity={1} />
            <Stop offset="0.38" stopColor={accent} stopOpacity={0.85} />
            <Stop offset="1" stopColor={accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#bentoGlow)" />
      </Svg>
    </View>
  );
}

/** The heart tile Bento mixes in with its policies, in their colour. */
export function BentoHeart({ colour }: { colour: string }) {
  return (
    <View style={styles.heart} pointerEvents="none">
      <Svg width={58} height={58} viewBox="0 0 24 24">
        <Path d="M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 5 6.4 5c2.1 0 3.6 1.2 4.4 2.6h2.4C14 6.2 15.5 5 17.6 5 21 5 23 8.4 21.6 11.7 19.5 16.4 12 21 12 21z" fill={colour} />
      </Svg>
    </View>
  );
}

/** Where the glow and the heart sit among the policy tiles: after the first, then after that. */
export function bentoPolicyCells<T>(rows: readonly T[]): ({ kind: "policy"; row: T; number: number } | { kind: "glow" } | { kind: "heart" })[] {
  const cells: ({ kind: "policy"; row: T; number: number } | { kind: "glow" } | { kind: "heart" })[] = [];
  rows.forEach((row, index) => {
    cells.push({ kind: "policy", row, number: index + 1 });
    if (index === 0) cells.push({ kind: "glow" }, { kind: "heart" });
  });
  return cells;
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  stage: { height: PHOTO_HEIGHT, overflow: "hidden", backgroundColor: "#2A2224" },
  bar: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: 999,
    paddingVertical: 5,
    paddingRight: 6,
    paddingLeft: 16,
    minHeight: 34,
  },
  barLinks: { flexDirection: "row", gap: 14, flexShrink: 1 },
  barLink: { fontFamily: "Montserrat-Medium", fontSize: 11 },
  barBook: { borderRadius: 999, paddingHorizontal: 13, paddingVertical: 6 },
  barBookText: { fontFamily: "Montserrat-ExtraBold", fontSize: 11 },
  foot: { position: "absolute", left: 18, right: 18, top: 0, height: PHOTO_HEIGHT, paddingTop: 70, justifyContent: "flex-end", overflow: "hidden" },
  tagLines: { fontFamily: "Montserrat-ExtraBold", fontSize: 11, lineHeight: 14 },
  nameRow: { flexDirection: "row", alignItems: "flex-end" },
  name: { flexShrink: 1, fontFamily: "Anton-Regular", letterSpacing: -0.6, includeFontPadding: false },
  tick: { marginLeft: 6, marginBottom: 14 },
  details: { paddingHorizontal: 18, paddingTop: 18, alignItems: "flex-start" },
  aboutRow: { flexDirection: "row", alignItems: "flex-end", gap: 14 },
  aboutText: { flex: 1.3 },
  aboutPhoto: { flex: 1, height: 132 },
  aboutBook: { marginTop: 10, paddingVertical: 8, paddingHorizontal: 10, alignItems: "center" },
  aboutBookText: { fontFamily: "Montserrat-ExtraBold", fontSize: 12 },
  titleWrap: { paddingTop: 6, paddingBottom: 12 },
  title: { fontFamily: "Anton-Regular", fontSize: 50, lineHeight: 62, letterSpacing: -0.3, includeFontPadding: false },
  boxRow: { flexDirection: "row", gap: BENTO_GAP },
  menuTile: { borderWidth: 1.5, borderRadius: 22, padding: 12, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  menuText: { flexShrink: 1, fontFamily: "Montserrat-ExtraBold", fontSize: 12, lineHeight: 15 },
  menuArrow: { fontFamily: "Montserrat-Medium", fontSize: 26, lineHeight: 28, marginLeft: 4 },
  quad: { flexDirection: "row", flexWrap: "wrap", gap: BENTO_GAP, position: "relative" },
  restRow: { marginTop: BENTO_GAP },
  tile: { height: BENTO_TILE_HEIGHT, borderRadius: 22, padding: 10, justifyContent: "flex-end", borderWidth: 1.5, borderColor: "transparent" },
  tileNumber: { fontFamily: "Montserrat-ExtraBold", fontSize: 12, lineHeight: 15 },
  tileName: { fontFamily: "Montserrat-ExtraBold", fontSize: 11, lineHeight: 14, textDecorationLine: "underline" },
  tilePrice: { fontFamily: "Montserrat-Medium", fontSize: 11, lineHeight: 15, marginTop: 3 },
  tileBar: { height: 5, borderRadius: 3, marginTop: 4 },
  pinch: { position: "absolute", width: 22, height: 22 },
  glow: { flex: 1, minHeight: 108, borderRadius: 20, overflow: "hidden" },
  heart: { flex: 1, minHeight: 108, alignItems: "center", justifyContent: "center" },
});
