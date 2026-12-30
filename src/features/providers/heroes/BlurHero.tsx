// src/features/providers/heroes/BlurHero.tsx
//
// The Blur page style, after the Gills café page the owner sent on 2026-12-09
// (round two, 6.jpg). A plain page (barePage) with a soft marble wash
// (pagePattern 'marble'). The top (hero 'blurTop'): the first word of their
// name huge and blurred in their colour, a sharp, tight lowercase version of
// it on top at the left, the rest of the name big at the right and a few
// small words of what they do and where placed round it, with a scribble.
// Under it a row of section links, "book" circled by hand in their colour,
// then their photo beside what they do in big capitals. With more than one
// photo picked it fades through them in turn (owner, 2026-12-10: "cycle
// through"), holding the first under Reduce Motion. Their About sits
// beside a photo of them with a cross drawn on it, its first sentence in heavy
// capitals and the rest light. Titles (heading 'blurCaps') are small, widely
// spaced capitals in their colour; services are rows (serviceLayout
// 'blurRows') with the Book word circled like the menu's; their work is three
// across with a word on each and a heart drawn over (photoLayout 'blurTiles');
// the ways in are stacked heavy capitals (blurPage).

import React, { useEffect, useId, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from "react-native-reanimated";
import Svg, { Defs, FeGaussianBlur, Filter, Path, Text as SvgText } from "react-native-svg";
import { HeroPhoto } from "../HeroPhoto";
import { HERO_PHOTO_LIMIT } from "../heroPhotos";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { sectionLabel, type SectionTitles } from "../page/sectionTitles";
import { accentOnSheet, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";

/** The mockup's card was 324 wide; the top's words are placed as shares of it. */
const MAST_WIDTH = 324;
const MAST_HEIGHT = 190;

/** Anton's capitals run about this share of the size wide. */
const ANTON_CAPS = 0.5;
/** Anton's lowercase, set tight. */
const ANTON_LOWER = 0.43;

/**
 * Anton's line, as a share of the size, with room for a capital. On iPhone a
 * line shorter than the font's own height draws nothing above the line's top,
 * and Anton's capitals stand 0.86 of the size over a 0.33 descent, so a
 * tighter line cut the top off a name lettered in capitals (owner, 2026-12-10).
 */
const ANTON_LINE = 1.22;

/** The name's first word, and the rest of it. A last letter or two ("Aesthetics
 *  N") stays beside the first word: set big across the page on its own it read
 *  as a gap in the name (owner, 2026-12-19). */
export function blurNameParts(name: string): { first: string; rest: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  const rest = words.slice(1).join(" ");
  return rest.length > 2 ? { first, rest } : { first: words.join(" "), rest: "" };
}

/**
 * The words of the top: the first word of the name (blurred huge, and sharp
 * at the left), the rest of the name (big at the right), the small words of
 * what they do and where, and the word beside the photo.
 */
export function blurWords(
  first: string,
  rest: string,
  kicker: string,
  location: string,
): { big: string; small: string[]; feature: string } {
  const parts = kicker.split("·").map(part => part.trim()).filter(Boolean);
  // One-word names: the first thing they do takes the big place at the right.
  const big = rest.trim() || (parts[0] ?? "").toLowerCase();
  const fromKicker = (rest.trim() ? parts : parts.slice(1)).slice(0, 2).map(part => part.toLowerCase());
  const place = location.trim().toLowerCase();
  return {
    big,
    small: [...fromKicker, ...(place ? [place] : [])],
    feature: (parts[0] ?? "").toUpperCase(),
  };
}

/** The ghost's size: as big as the mockup's 128, smaller when the word wouldn't fit across. */
export function blurGhostSize(word: string, width: number): number {
  if (width <= 0) return 0;
  return Math.max(16, Math.min(128 * (width / MAST_WIDTH), Math.floor(width / (Math.max(1, word.length) * ANTON_CAPS))));
}

/** A word's size in Anton lowercase so it fits `room`, no bigger than `most`. */
function fitLower(word: string, room: number, most: number): number {
  return Math.max(16, Math.min(most, Math.floor(room / (Math.max(1, word.length) * ANTON_LOWER))));
}

/** The small words' places round the name, as shares of the mockup's card. */
const SMALL_PLACES = [
  { left: 236 / MAST_WIDTH, top: 58 },
  { left: 196 / MAST_WIDTH, top: 104 },
  { left: 150 / MAST_WIDTH, top: 168 },
];

/** How long each photo beside what they do shows before the next fades in. */
export const BLUR_PHOTO_HOLD_MS = 3500;
/** How long the fade between two photos takes. */
const BLUR_PHOTO_FADE_MS = 700;

/** The photo after `index` of `count`, round to the first. */
export function nextBlurPhoto(index: number, count: number): number {
  return count > 0 ? (index + 1) % count : 0;
}

/** One of the photos beside what they do, faded in while it's the one showing. */
function BlurCyclePhoto({ uri, showing, still }: { uri: string; showing: boolean; still: boolean }) {
  const look = useAnimatedStyle(() => ({
    opacity: still ? (showing ? 1 : 0) : withTiming(showing ? 1 : 0, { duration: BLUR_PHOTO_FADE_MS }),
  }), [showing, still]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, look]} pointerEvents="none">
      <HeroPhoto uri={uri} />
    </Animated.View>
  );
}

/** The sections the links show in Branding's preview, where there's no page to jump to. */
const PREVIEW_TABS: readonly PageSectionKey[] = ["services", "policies", "about"];

/** The links in the mockup's order: services and policies, "book", then About. */
export function blurNavOrder<T extends { key: PageSectionKey }>(tabs: readonly T[]): { before: T[]; after: T[] } {
  const before = tabs.filter(tab => tab.key === "services" || tab.key === "policies");
  const after = tabs.filter(tab => tab.key === "about").slice(0, 1);
  return { before, after };
}

/** A hand-drawn ring round a word, in their colour. */
export function BlurCircle({ colour }: { colour: string }) {
  return (
    <View style={styles.circle} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 120 40" preserveAspectRatio="none">
        <Path d="M8 22C10 8 60 2 100 8s14 22-30 26S4 34 12 16" fill="none" stroke={colour} strokeWidth={1.4} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** A scribble in the ink, as if a pen were tried on the page. */
export function BlurScribble({ ink, width = 44, height = 30 }: { ink: string; width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 44 30" pointerEvents="none">
      <Path d="M4 16c6-10 12 8 18-2s10 6 16-4M6 22c8-12 14 6 22-4M10 8l24 16M30 4L12 26" fill="none" stroke={ink} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

/** A cross drawn in their colour. */
export function BlurCross({ colour, size = 26 }: { colour: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M6 6l12 12M18 6L6 18" fill="none" stroke={colour} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

/** A heart drawn in their colour. */
export function BlurHeart({ colour, size = 50 }: { colour: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M12 20.5S3.5 15 3.5 9.2A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8.5 2.2C20.5 15 12 20.5 12 20.5z" fill="none" stroke={colour} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** The word huge and out of focus in their colour, centred. */
export function BlurGhost({ word, width, colour }: { word: string; width: number; colour: string }) {
  const id = `blur-ghost-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const size = blurGhostSize(word, width);
  if (size <= 0 || !word) return null;
  const height = Math.round(size * 1.3);
  return (
    <Svg width={width} height={height} style={styles.ghost} pointerEvents="none">
      <Defs>
        <Filter id={id} x="-20%" y="-30%" width="140%" height="160%">
          <FeGaussianBlur stdDeviation={Math.max(3, (7 * size) / 128)} />
        </Filter>
      </Defs>
      <SvgText
        x={width / 2}
        y={Math.round(size * 0.98)}
        textAnchor="middle"
        fontFamily="Anton-Regular"
        fontSize={size}
        letterSpacing={-0.02 * size}
        fill={colour}
        opacity={0.9}
        filter={`url(#${id})`}
      >
        {word}
      </SvgText>
    </Svg>
  );
}

export function BlurHero({
  pickedFont = null,
  name,
  kicker,
  location,
  accent,
  heroText,
  photoUris,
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
  /** What they do, its parts split by "·" ("Lashes · Brows"). */
  kicker: string;
  location: string;
  accent: string;
  heroText: string;
  /** Their picked photos; more than one and they take turns. */
  photoUris: readonly string[];
  /** Opens the photo showing, by its place in `photoUris`. */
  onOpenPhoto?: ((index: number) => void) | undefined;
  tabs?: readonly { key: PageSectionKey; onPress: () => void }[] | undefined;
  /** The provider's own section names, for the links. */
  sectionTitles?: SectionTitles | null | undefined;
  /** Jumps to Services; left out on a link-only page, and then there's no "book". */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** Branding → Your Photos switched off: the word they do stands without the photo beside it. */
  photosOff?: boolean;
}) {
  const nameCase = useHeroNameCase();
  const still = useReducedMotion();
  const photos = photoUris.slice(0, HERO_PHOTO_LIMIT);
  const [showing, setShowing] = useState(0);
  const count = photos.length;
  useEffect(() => {
    if (still || count < 2) { setShowing(0); return; }
    const timer = setInterval(() => setShowing(index => nextBlurPhoto(index, count)), BLUR_PHOTO_HOLD_MS);
    return () => clearInterval(timer);
  }, [still, count]);
  const current = showing < count ? showing : 0;
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { first, rest } = blurNameParts(letterName(name, "lower", nameCase));
  const ghost = letterName(name, "upper", nameCase).trim().split(/\s+/)[0] ?? "";
  const { big, small, feature } = blurWords(first, rest, kicker, location);
  const scale = width / MAST_WIDTH;
  // A picked font takes the room Anton was measured for.
  const crispSize = pickedFitSize(fitLower(first, width * 0.6, 64 * Math.max(0.85, scale)), [first], pickedFont, "Anton-Regular", -0.03);
  const bigSize = pickedFitSize(fitLower(big, width * 0.5, 40 * Math.max(0.85, scale)), [big], pickedFont, "Anton-Regular", -0.03);
  const shown: readonly { key: PageSectionKey; onPress: (() => void) | undefined }[] = tabs ?? PREVIEW_TABS.map(key => ({ key, onPress: undefined }));
  const { before, after } = blurNavOrder(shown);
  const link = ({ key, onPress }: { key: PageSectionKey; onPress: (() => void) | undefined }) => (
    <TouchableOpacity
      key={key}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8 }}
      accessibilityRole="link"
      accessibilityLabel={tr("discover.page.goToA11y", { name: sectionLabel(sectionTitles, key) })}
    >
      <Text style={[styles.navText, { color: heroText }]}>{sectionLabel(sectionTitles, key).toLowerCase()}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <View style={[styles.mast, { height: Math.round(MAST_HEIGHT * Math.max(0.9, scale)) }]} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0 ? (
          <>
            <View style={[styles.ghostPlace, { top: Math.round(30 * scale) }]} accessible={false} importantForAccessibility="no-hide-descendants">
              <BlurGhost word={ghost} width={width} colour={accent} />
            </View>
            <View style={styles.crispRow}>
              <Text style={withScriptRoom([styles.crisp, { color: heroText, fontSize: crispSize, lineHeight: Math.ceil(crispSize * ANTON_LINE), letterSpacing: -0.03 * crispSize }, pickedFaceOnly(pickedFont)])} numberOfLines={1}>
                {first}
              </Text>
              {tick ? <View style={styles.tick}>{tick}</View> : null}
            </View>
            <View style={[styles.scribble, { left: Math.round(205 * scale), top: Math.round(14 * scale) }]}>
              <BlurScribble ink={heroText} />
            </View>
            {small.map((word, index) => {
              const place = SMALL_PLACES[index]!;
              const left = Math.round(width * place.left);
              return (
                <Text
                  key={`${index}-${word}`}
                  style={withScriptRoom([styles.small, { color: heroText, left, top: Math.round(place.top * Math.max(0.9, scale)), maxWidth: Math.max(40, width - left - 10) }, pickedFaceOnly(pickedFont)])}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                >
                  {word}
                </Text>
              );
            })}
            {big ? (
              <Text
                style={withScriptRoom([styles.big, { color: heroText, fontSize: bigSize, lineHeight: Math.ceil(bigSize * ANTON_LINE), letterSpacing: -0.03 * bigSize, top: Math.round(120 * Math.max(0.9, scale)) }, pickedFaceOnly(pickedFont)])}
                numberOfLines={1}
              >
                {big}
              </Text>
            ) : null}
          </>
        ) : null}
      </View>
      <View style={styles.nav}>
        {before.map(link)}
        {onBookNow || !tabs ? (
          <TouchableOpacity
            disabled={!onBookNow}
            onPress={onBookNow}
            hitSlop={{ top: 8, bottom: 8 }}
            accessibilityRole="button"
            accessibilityLabel={tr("discover.page.bookATreatment")}
            style={styles.circled}
          >
            <Text style={[styles.navText, { color: heroText }]}>{tr("discover.page.book").toLowerCase()}</Text>
            <BlurCircle colour={accent} />
          </TouchableOpacity>
        ) : null}
        {after.map(link)}
      </View>
      <View style={styles.feature}>
        {photosOff ? null : (
        <TouchableOpacity
          activeOpacity={0.9}
          disabled={count === 0 || !onOpenPhoto}
          onPress={() => onOpenPhoto?.(current)}
          accessibilityRole={count > 0 ? "imagebutton" : undefined}
          accessibilityLabel={count > 0 ? tr("discover.page.featuredWork", { name }) : undefined}
          style={[styles.featurePhoto, { backgroundColor: withAlpha(heroText, 0.08) }]}
        >
          {count === 1 ? <HeroPhoto uri={photos[0]!} /> : photos.map((uri, index) => (
            <BlurCyclePhoto key={`${index}-${uri}`} uri={uri} showing={index === current} still={still} />
          ))}
        </TouchableOpacity>
        )}
        {feature ? (
          <Text style={[styles.featureWord, { color: heroText }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
            {feature}
          </Text>
        ) : <View style={styles.featureWordRoom} />}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/**
 * Their About split as the reference sets it: the first sentence big, the
 * rest under it. A line break ends the first sentence too, so an About that
 * opens "Welcome" on a line of its own leads with "Welcome" rather than
 * running every paragraph together as the heading. One sentence is all
 * heading.
 */
export function blurAboutParts(text: string | null | undefined): { lead: string; rest: string } {
  const whole = (text ?? "").trim();
  const sentence = whole.match(/^.+?[.!?](?=\s)/);
  const lineBreak = whole.indexOf("\n");
  const ends = [sentence ? sentence[0].length : -1, lineBreak].filter(at => at > 0);
  const at = ends.length > 0 ? Math.min(...ends) : whole.length;
  const lead = whole.slice(0, at).trim();
  const rest = whole.slice(at).trim();
  return { lead, rest };
}

/** Blur's About: a photo of them with a cross drawn on it, the words beside. */
export function BlurAbout({
  uri,
  name,
  accent,
  lead,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  accent: string;
  /** The first sentence, drawn by the page (it translates there). */
  lead: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.aboutRow}>
      {uri ? (
        <View style={styles.aboutPhotoWrap}>
          <Image source={{ uri }} style={styles.aboutPhoto} fadeDuration={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
          <View style={styles.cross}><BlurCross colour={accent} /></View>
        </View>
      ) : null}
      <View style={styles.aboutText}>
        {lead}
        {children}
      </View>
    </View>
  );
}

/** A section's title as Blur sets it: small, widely spaced capitals in their colour. */
export function BlurTitle({ title, colour }: { title: string; colour: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={[styles.title, { color: colour }]} numberOfLines={2}>{title.toUpperCase()}</Text>
    </View>
  );
}

/** Their colour where it has to read as words on the page. */
export function blurRed(accent: string, page: string): string {
  return accentOnSheet(accent, page, 3);
}

/** Most photos the tiles show on the page. */
export const BLUR_TILE_LIMIT = 3;

/** The word on a tile: its caption in capitals, kept short. */
export function blurTileWord(caption: string | null | undefined): string {
  const words = (caption ?? "").trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).join(" ").toUpperCase();
}

/** Their work three across, a word on each, the middle one's in their colour, and a heart drawn over. */
export function BlurTiles({
  items,
  accent,
  onOpen,
}: {
  items: readonly { id: string; uri: string; caption: string }[];
  accent: string;
  onOpen?: ((index: number) => void) | undefined;
}) {
  const [width, setWidth] = useState(0);
  const tile = width > 0 ? (width - 12) / 3 : 0;
  return (
    <View style={styles.tiles} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {items.slice(0, BLUR_TILE_LIMIT).map((item, index) => {
        const word = blurTileWord(item.caption);
        return (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.9}
            disabled={!onOpen}
            onPress={() => onOpen?.(index)}
            accessibilityRole="imagebutton"
            accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            style={styles.tile}
          >
            <Image source={{ uri: item.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" fadeDuration={0} />
            {word ? (
              <Text style={[styles.tileWord, { color: index === 1 ? accent : "#FFFFFF" }]} numberOfLines={1}>{word}</Text>
            ) : null}
          </TouchableOpacity>
        );
      })}
      {tile > 0 && items.length > 1 ? (
        <View style={[styles.heart, { left: Math.round(tile - 13) }]} pointerEvents="none">
          <BlurHeart colour={accent} />
        </View>
      ) : null}
    </View>
  );
}

export interface BlurPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
}

/** Blur's policies: the name in heavy capitals, its words light under it, a fine rule between. */
export function BlurPolicies({ rows, ink, sub }: { rows: readonly BlurPolicyRow[]; ink: string; sub: string }) {
  const line = withAlpha(ink, 0.25);
  return (
    <View>
      {rows.map(row => (
        <View key={row.label} style={[styles.policyRow, { borderBottomColor: line }]}>
          <Text style={[styles.policyLabel, { color: ink }]}>{row.label.toUpperCase()}</Text>
          <Text style={[styles.policyText, { color: sub }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.policyText, { color: sub }]}>{note}</Text>)}
        </View>
      ))}
    </View>
  );
}

/** The rule under a service row: the ink at a quarter. */
export function blurRule(page: string): string {
  return withAlpha(isDarkColor(page) ? "#F4F2EF" : "#0D0D0D", 0.25);
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  mast: { position: "relative", overflow: "hidden" },
  ghostPlace: { position: "absolute", left: 0, right: 0 },
  ghost: { overflow: "visible" },
  crispRow: { position: "absolute", left: 16, top: 12, flexDirection: "row", alignItems: "flex-start" },
  crisp: { fontFamily: "Anton-Regular", includeFontPadding: false },
  tick: { marginLeft: 4, marginTop: 10 },
  scribble: { position: "absolute" },
  small: { position: "absolute", fontFamily: "Anton-Regular", fontSize: 13, lineHeight: 17, letterSpacing: -0.13 },
  big: { position: "absolute", right: 14, fontFamily: "Anton-Regular", includeFontPadding: false },
  nav: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12 },
  navText: { fontFamily: "Montserrat-ExtraBold", fontSize: 14, lineHeight: 19 },
  circled: { position: "relative" },
  circle: { position: "absolute", left: -12, right: -12, top: -8, bottom: -8 },
  feature: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 },
  featurePhoto: { flex: 1, height: 84, overflow: "hidden" },
  featureWord: { flex: 1.1, fontFamily: "Anton-Regular", fontSize: 44, lineHeight: Math.ceil(44 * ANTON_LINE), letterSpacing: -0.4 },
  featureWordRoom: { flex: 1.1 },
  details: { paddingHorizontal: 16, paddingTop: 12, alignItems: "flex-start" },
  aboutRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  aboutPhotoWrap: { flex: 1, position: "relative" },
  aboutPhoto: { width: "100%", height: 150 },
  cross: { position: "absolute", right: -6, top: -12 },
  aboutText: { flex: 1 },
  titleWrap: { paddingBottom: 6 },
  title: { fontFamily: "Montserrat-ExtraBold", fontSize: 15, lineHeight: 20, letterSpacing: 3.6 },
  tiles: { flexDirection: "row", gap: 6, position: "relative", paddingBottom: 6 },
  tile: { flex: 1, height: 96, overflow: "hidden", justifyContent: "flex-end", alignItems: "center" },
  tileWord: { fontFamily: "Anton-Regular", fontSize: 14, lineHeight: 18, marginBottom: 4, paddingHorizontal: 4 },
  heart: { position: "absolute", bottom: 0 },
  policyRow: { paddingVertical: 10, borderBottomWidth: 1 },
  policyLabel: { fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 17 },
  policyText: { fontFamily: "Jost-Light", fontSize: 11.5, lineHeight: 16, marginTop: 4, textTransform: "uppercase" },
});
