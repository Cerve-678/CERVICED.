// src/features/providers/heroes/BentoHero.tsx
//
// The Bento page style, after the Madison Glow studio site the owner sent on
// 2026-12-09 (round two, 7.jpg). A plain page with no content area
// (barePage). The top (hero 'bentoTop'): a pill of section links, then
// their photo across the page with what they do and where in small heavy
// capitals and the name in tall condensed capitals of their colour along its
// foot. Section titles (heading 'bentoCaps') are big condensed capitals in
// their colour. Services (serviceLayout 'bentoMenu', drawn by
// ProviderPageServices) are each a rounded outlined tile, "1/" over the name
// in condensed capitals. Policies (policies 'bentoTiles') are outlined tiles
// two across with a soft glow and a heart mixed in. On 2026-12-09 the owner
// asked for the pill above the photo rather than over it and the bento box
// of services came out; the glow and the heart stayed ("keep the heart and
// the other thing").

import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { HeroPhoto } from "../HeroPhoto";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { sectionLabel, type SectionTitles } from "../page/sectionTitles";
import { accentOnSheet, blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { antonFitSize, antonStackLine, antonWidth } from "./antonFit";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";

/** The ink the mockup sets on light pages and on its tiles. */
const BENTO_INK = "#1A1617";

/**
 * Bento's colours on a page: the tiles are their colour with ink that reads
 * on it, the outlines and Book are the page's ink on a light page and their
 * colour on a dark one, and the titles are their colour moved until it reads
 * on the page. On a dark page the outline is moved until it reads, but Book
 * is filled with their colour as picked, its word in the ink that reads on
 * it (owner, 2026-12-23: a black accent came out grey).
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
    button: dark ? accent : ink,
    buttonInk: dark ? (isDarkColor(accent) ? "#FFFFFF" : BENTO_INK) : accentOnSheet(accent, BENTO_INK, 4.5),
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

/** How Bento's name is spaced: a little tight, as on the reference. */
const BENTO_NAME_SPACING = -0.6;

/**
 * The name on one line, or two as even in width as they can be ("HALO LASH"
 * / "& BROW"), with the size the wider line fits in `width`.
 */
export function bentoNameLines(caps: string, width: number): { lines: string[]; size: number } {
  const words = caps.trim().split(/\s+/).filter(Boolean);
  const fit = (lines: readonly string[]) => antonFitSize(lines, width, 28, 72, BENTO_NAME_SPACING);
  const one = words.join(" ");
  if (words.length < 2 || fit([one]) >= 52) return { lines: [one], size: fit([one]) };
  let best = { lines: [one], widest: antonWidth(one, 1) };
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const widest = Math.max(antonWidth(lines[0]!, 1), antonWidth(lines[1]!, 1));
    if (widest < best.widest) best = { lines, widest };
  }
  return { lines: best.lines, size: fit(best.lines) };
}

/** The sections the floating pill links to in Branding's preview, where there's no page to jump to. */
const PREVIEW_TABS: readonly PageSectionKey[] = ["services", "policies", "reviews"];

/** How tall the photo is, under the pill. */
const PHOTO_HEIGHT = 300;

export function BentoHero({
  pickedFont = null,
  name,
  heroText,
  kicker,
  location,
  accent,
  photoUri,
  onOpenPhoto,
  tabs,
  sectionTitles,
  onBookNow,
  tick,
  details,
  photosOff = false,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** The page's ink, for the pill of links above the photo. */
  heroText: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  accent: string;
  /** Their one chosen photo. */
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  /** The pill's links: each section and its jump; left out in the preview. */
  tabs?: readonly { key: PageSectionKey; onPress: () => void }[] | undefined;
  /** The provider's own section names, for the links. */
  sectionTitles?: SectionTitles | null | undefined;
  /** Jumps to Services; left out on a link-only page, and then there's no Book. */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** Branding → Your Photos switched off: no photo, the name on the page in its ink. */
  photosOff?: boolean;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = React.useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  // Their colour over the photo's dark foot: lifted until it reads there, at
  // 4.5 rather than 3 so the name stands out a little more (owner, 2026-12-09).
  const onPhoto = photosOff ? heroText : accentOnSheet(accent, "#2A2224", 4.5);
  const shown = tabs ?? PREVIEW_TABS.map(key => ({ key, onPress: undefined }));
  const lines = bentoTagLines(kicker, location);
  // The name fills the width on up to two lines, leaving room for the verified tick.
  const caps = letterName(name, "upper", nameCase);
  const { lines: nameLines, size: ownSize } = bentoNameLines(caps, Math.max(0, width - 36 - (tick ? 26 : 0)));
  // A picked font takes the room Anton was measured for.
  const size = pickedFitSize(ownSize, nameLines, pickedFont, "Anton-Regular");
  const bookInk = isDarkColor(accent) ? "#FFFFFF" : BENTO_INK;
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <View style={[styles.bar, { backgroundColor: withAlpha(heroText, 0.08) }]}>
        <View style={styles.barLinks}>
          {shown.map(({ key, onPress }) => (
            <TouchableOpacity
              key={key}
              disabled={!onPress}
              onPress={onPress}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              accessibilityRole="link"
              accessibilityLabel={tr("discover.page.goToA11y", { name: sectionLabel(sectionTitles, key) })}
            >
              <Text style={[styles.barLink, { color: heroText }]}>{sectionLabel(sectionTitles, key).toLowerCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {onBookNow ? (
          <TouchableOpacity onPress={onBookNow} activeOpacity={0.85} accessibilityRole="button" style={[styles.barBook, { backgroundColor: accent }]}>
            <Text style={[styles.barBookText, { color: bookInk }]}>{tr("discover.page.book")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.photoArea}>
      {photosOff ? null : (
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
          colors={["rgba(20,16,17,0)", "rgba(20,16,17,0.24)", "rgba(20,16,17,0.72)"]}
          locations={[0, 0.45, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </TouchableOpacity>
      )}
      <View style={photosOff ? styles.footAlone : styles.foot} pointerEvents="box-none">
        {lines.length > 0 ? (
          <Text style={[styles.tagLines, { color: onPhoto }]} numberOfLines={4}>{lines.join("\n")}</Text>
        ) : null}
        <View accessible accessibilityRole="header" accessibilityLabel={name}>
          {width > 0
            ? nameLines.map((line, index) => (
                <View key={line} style={styles.nameRow}>
                  <Text style={withScriptRoom([styles.name, { color: onPhoto }, antonStackLine(size, 0.96), pickedFaceOnly(pickedFont)])}>{line}</Text>
                  {tick && index === nameLines.length - 1 ? <View style={styles.tick}>{tick}</View> : null}
                </View>
              ))
            : null}
        </View>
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
            <Text style={[styles.aboutBookText, { color: ink }]}>{tr("discover.page.bookATreatment")}</Text>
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
      <Text style={withScriptRoom([styles.title, { color: colour }])} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
        {title.toUpperCase()}
      </Text>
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
    marginHorizontal: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  photoArea: { position: "relative" },
  footAlone: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: 6 },
  foot: { position: "absolute", left: 18, right: 18, top: 0, height: PHOTO_HEIGHT, paddingTop: 16, paddingBottom: 16, justifyContent: "flex-end" },
  tagLines: { fontFamily: "Montserrat-ExtraBold", fontSize: 11, lineHeight: 14, marginBottom: 8 },
  nameRow: { flexDirection: "row", alignItems: "flex-end" },
  name: { flexShrink: 1, fontFamily: "Anton-Regular", letterSpacing: BENTO_NAME_SPACING, includeFontPadding: false },
  tick: { marginLeft: 6, marginBottom: 10 },
  details: { paddingHorizontal: 18, paddingTop: 18, alignItems: "flex-start" },
  aboutRow: { flexDirection: "row", alignItems: "flex-end", gap: 14 },
  aboutText: { flex: 1.3 },
  aboutPhoto: { flex: 1, height: 132 },
  aboutBook: { marginTop: 10, paddingVertical: 8, paddingHorizontal: 10, alignItems: "center" },
  aboutBookText: { fontFamily: "Montserrat-ExtraBold", fontSize: 12 },
  titleWrap: { paddingTop: 6, paddingBottom: 12 },
  title: { fontFamily: "Anton-Regular", fontSize: 50, lineHeight: 62, letterSpacing: -0.3, includeFontPadding: false },
  glow: { flex: 1, minHeight: 108, borderRadius: 20, overflow: "hidden" },
  heart: { flex: 1, minHeight: 108, alignItems: "center", justifyContent: "center" },
});
