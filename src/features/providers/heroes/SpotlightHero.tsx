// src/features/providers/heroes/SpotlightHero.tsx
//
// The Spotlight page style, from the "POV: I designed your booking site"
// videos the owner sent on 2026-12-04 (Stella's DESIGNS, and its portfolio
// shot). Satin in the page's colour behind the whole page (satinPage,
// SpotlightSatin), no content area (barePage). The top (hero
// 'spotlightTop'): the name as a mark beside a square Book, then their
// first chosen photo lighting the right of the top and fading into the
// satin, the first word of the name in Parisienne stacked on the rest in DM
// Serif capitals, that photo's own caption as the look it shows, and their
// About. Titles (heading 'spotlightScript') are a script word in the accent
// over serif capitals ("the" over MENU); the Work section's is a serif line
// with its end in italic in the accent. The Work (photoLayout
// 'spotlightRail') is a swipe row of big frames, each with its tag on the
// photo, its caption in italic and its price, counted "02 / 12" with a
// progress line under the row.

import React, { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { HeroPhoto } from "../HeroPhoto";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { tr } from "../../../i18n";
import { nameLines } from "./nameLines";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";

import { withScriptRoom } from "./scriptRoom";
import { pickedFace } from "./pickedFace";
const SOLID_HEX = /^#[0-9a-f]{6}$/i;

/** The accent where it reads on `ground` (3:1), else moved until it does. */
export function spotlightAccent(accent: string, ground: string): string {
  if (!SOLID_HEX.test(accent) || !SOLID_HEX.test(ground)) return accent;
  return contrastRatio(accent, ground) >= 3 ? accent : accentOnSheet(accent, ground, 3);
}

/**
 * Satin behind the whole page: soft diagonal folds of light and shade over
 * the page's colour, brighter folds on a dark page, deeper shade on a pale
 * one. Drawn with gradients only, so it costs nothing to scroll over.
 */
export function SpotlightSatin({ colour, style }: { colour: string; style?: object }) {
  const dark = SOLID_HEX.test(colour) ? isDarkColor(colour) : true;
  // On a pale page the folds stay faint, a sheen rather than streaks of
  // white and patches of brown (user, 12-04: good in dark, adjust light).
  const fold = dark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.34)";
  const shade = dark ? "rgba(0,0,0,0.5)" : withAlpha(SOLID_HEX.test(colour) ? blend(colour, "#000000", 0.45) : "#5A3C28", 0.12);
  const clear = "rgba(0,0,0,0)";
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colour }, style]} pointerEvents="none">
      <LinearGradient
        colors={[clear, fold, clear, clear, shade, clear]}
        locations={[0.08, 0.15, 0.23, 0.34, 0.43, 0.52]}
        start={{ x: 0, y: 0.1 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[clear, fold, clear, clear, fold, clear]}
        locations={[0.3, 0.38, 0.46, 0.6, 0.67, 0.75]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 0.6 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[clear, shade, clear]}
        locations={[0.5, 0.63, 0.78]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.4, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

/** The name as Spotlight sets it: the first word in script, the rest in
 *  serif capitals under it. A one-word name is all capitals. */
export function spotlightName(name: string, nameCase: NameCase | null = null): { script: string; caps: string } {
  const upper = (text: string) => letterName(text, "upper", nameCase);
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { script: "", caps: upper(words[0] ?? "") };
  return { script: words[0]!, caps: upper(words.slice(1).join(" ")) };
}

/** DM Serif Display's capitals, as a share of the size, with a little to spare. */
const SERIF_CAPS_ADVANCE = 0.7;

/** The capitals' size for a box `width` wide: as big as fits on up to two lines. */
export function spotlightCapsSize(caps: string, width: number): number {
  const longest = Math.max(...spotlightCapsLines(caps, width).map(line => line.length));
  return Math.floor(Math.max(30, Math.min(66, width / Math.max(1, longest * SERIF_CAPS_ADVANCE))));
}

/** The lines spotlightCapsSize measures the capitals as: one when they fit at
 *  44 or more (or are one word), else two halves as even as the words allow. */
export function spotlightCapsLines(caps: string, width: number): string[] {
  const oneLine = width / Math.max(1, caps.length * SERIF_CAPS_ADVANCE);
  return oneLine >= 44 || !caps.includes(" ") ? [caps] : balancedHalves(caps);
}

/** A line of words split in two halves as even as the words allow. */
function balancedHalves(text: string): string[] {
  const words = text.split(" ");
  let best = [text];
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) { best = [a, b]; bestDiff = diff; }
  }
  return best;
}

/** Each section's two words: the script word, then the capitals under it.
 *  Null leaves the section untitled: the reviews read on their own (user,
 *  12-04: "remove kind words text"). */
export const SPOTLIGHT_WORDS: Record<PageSectionKey, [string, string] | null> = {
  about: ["meet", "THE ARTIST"],
  policies: ["the", "RULES"],
  services: ["the", "MENU"],
  reviews: null,
  hours: ["open", "HOURS"],
  contact: ["say", "HELLO"],
  info: ["good to", "KNOW"],
  portfolio: ["the", "WORK"],
  specialities: ["what I", "LOVE"],
  policyPages: ["the full", "POLICY"],
  keyInfo: ["the", "DETAILS"],
  faq: ["your", "QUESTIONS"],
  aftercare: ["after", "CARE"],
  custom: ["", "MORE"],
  disclaimer: ["please", "NOTE"],
};

/** A section's words, a Custom section's own name standing in as capitals. */
export function spotlightWords(section: PageSectionKey, custom: string | null): [string, string] | null {
  return custom ? ["", custom.trim().toUpperCase()] : SPOTLIGHT_WORDS[section];
}

/** Spotlight's title: a script word in the accent over serif capitals. The
 *  Work's is its own: "THE WORK" over a serif line ending in italic. */
export function SpotlightTitle({
  section,
  custom,
  ink,
  sub,
  accent,
  label,
}: {
  section: PageSectionKey;
  custom: string | null;
  ink: string;
  sub: string;
  /** Already moved to read on the page. */
  accent: string;
  label: string;
}) {
  if (section === "portfolio" && !custom) {
    return (
      <View accessible accessibilityRole="header" accessibilityLabel={label} style={styles.titleWrap}>
        <Text style={[styles.over, { color: sub }]}>{tr("discover.page.spotlightWorkOver").toUpperCase()}</Text>
        <Text style={[styles.workLine, { color: ink }]}>
          {tr("discover.page.spotlightWorkLead")}
          <Text style={[styles.workItalic, { color: accent }]}>{tr("discover.page.spotlightWorkEnd")}</Text>
        </Text>
      </View>
    );
  }
  const words = spotlightWords(section, custom);
  // Untitled on the page, but a screen reader still hears the section's name.
  if (!words) return <View accessible accessibilityRole="header" accessibilityLabel={label} style={styles.untitled} />;
  const [script, caps] = words;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={label} style={styles.titleWrap}>
      {script ? <Text style={withScriptRoom([styles.titleScript, { color: accent }])} numberOfLines={1}>{script}</Text> : null}
      <Text style={[styles.titleCaps, { color: ink }]} numberOfLines={2}>{caps}</Text>
    </View>
  );
}

/** One portfolio photo as the rail draws it. */
export interface SpotlightRailItem {
  id: string;
  image_url: string;
  caption: string | null;
  tags: readonly string[] | null;
  price: number | null;
}

/** "£110" for a photo's own price; "" when it has none. */
export function spotlightPrice(price: number | null): string {
  if (price == null || !Number.isFinite(price) || price <= 0) return "";
  return `£${Number.isInteger(price) ? price : price.toFixed(2)}`;
}

/** "02 / 12": which frame is in view, of how many. */
export function spotlightCount(index: number, total: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.min(total, index + 1))} / ${pad(total)}`;
}

const RAIL_SHARE = 0.62;
const RAIL_GAP = 10;

/** The Work as a swipe row of big frames, counted under the row. */
export function SpotlightRail({
  items,
  ink,
  sub,
  rule,
  chipGround,
  onOpen,
  interactive,
}: {
  items: readonly SpotlightRailItem[];
  ink: string;
  sub: string;
  rule: string;
  /** The page's colour, which the tag's label is laid on. */
  chipGround: string;
  onOpen: (index: number) => void;
  interactive: boolean;
}) {
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(0);
  const tile = Math.round(width * RAIL_SHARE);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (tile <= 0) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / (tile + RAIL_GAP));
    setAt(prev => (prev === next ? prev : next));
  }, [tile]);
  const progress = useMemo(() => (items.length > 0 ? (Math.min(items.length, at + 1) / items.length) * 100 : 0), [at, items.length]);
  return (
    <View onLayout={onLayout}>
      {tile > 0 ? (
        <FlatList
          data={items}
          horizontal
          keyExtractor={item => item.id}
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          snapToInterval={tile + RAIL_GAP}
          decelerationRate="fast"
          onScroll={onScroll}
          scrollEventThrottle={32}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={5}
          contentContainerStyle={{ gap: RAIL_GAP, paddingRight: width - tile }}
          renderItem={({ item, index }) => {
            const tag = item.tags?.find(Boolean);
            const price = spotlightPrice(item.price);
            return (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => onOpen(index)}
                disabled={!interactive}
                accessibilityRole="imagebutton"
                accessibilityLabel={item.caption || `Portfolio photo ${index + 1} of ${items.length}`}
                style={{ width: tile }}
              >
                <View style={[styles.frame, { backgroundColor: withAlpha(ink, 0.08) }]}>
                  <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
                  {tag ? (
                    <View style={[styles.chip, { backgroundColor: withAlpha(chipGround, 0.85) }]}>
                      <Text style={[styles.chipText, { color: ink }]} numberOfLines={1}>{tag.toUpperCase()}</Text>
                    </View>
                  ) : null}
                </View>
                {item.caption ? <Text style={[styles.caption, { color: ink }]} numberOfLines={1}>{item.caption}</Text> : null}
                {price ? (
                  <View style={[styles.priceRow, { borderTopColor: rule }]}>
                    <Text style={[styles.price, { color: sub }]}>{price}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          }}
        />
      ) : null}
      {items.length > 1 ? (
        <View style={styles.count} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={[styles.countText, { color: sub }]}>{spotlightCount(at, items.length)}</Text>
          <View style={[styles.countLine, { backgroundColor: rule }]}>
            <View style={[styles.countFill, { width: `${progress}%`, backgroundColor: ink }]} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** How far above the hero the plate reaches, to cover the space over the nav. */
const PLATE_REACH = 400;
/** The stage's foot before it has been measured: nav plus the 380pt stage. */
const STAGE_FOOT_GUESS = 440;

export function SpotlightHero({
  pickedFont = null,
  name,
  accent,
  groundColour,
  heroText,
  heroSub,
  photoUri,
  caption,
  onOpenPhoto,
  renderLogo,
  tick,
  about,
  details,
  onBookNow,
  photosOff = false,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  accent: string;
  /** The page's colour, which the photo fades into. */
  groundColour: string;
  heroText: string;
  heroSub: string;
  /** Their first chosen photo. */
  photoUri?: string | undefined;
  /** That photo's own portfolio caption ("Nude Flame"), shown as the look it is. */
  caption?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  about: React.ReactNode;
  details: React.ReactNode;
  onBookNow?: (() => void) | undefined;
  /** Branding → Your Photos switched off: no stage kept for a photo, the name straight under the bar. */
  photosOff?: boolean;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { script, caps } = spotlightName(name, nameCase);
  const capsSize = spotlightCapsSize(caps, Math.max(0, width - 36));
  const blockColour = spotlightAccent(accent, groundColour);
  const blockInk = isDarkColor(blockColour) ? "#FFFFFF" : "#17120A";
  const clear = withAlpha(groundColour, 0);
  // Where the photo's stage ends, so the plain plate under the top stops there.
  const [stageFoot, setStageFoot] = useState(STAGE_FOOT_GUESS);
  const onStageLayout = (e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    setStageFoot(Math.round(y + height));
  };
  const book = onBookNow ? (
    <TouchableOpacity
      onPress={onBookNow}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={tr("discover.page.bookNowGoToServices")}
      style={[styles.block, { backgroundColor: blockColour }]}
    >
      <Text style={[styles.blockText, { color: blockInk }]}>{tr("discover.page.book").toUpperCase()}</Text>
    </TouchableOpacity>
  ) : null;
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {/* The page's satin is fixed behind the scroll, so the photo can't melt
          into it without an edge. The top sits on a plain plate of the page
          colour instead, which fades into the satin under the photo. */}
      <View pointerEvents="none" style={[styles.plate, { height: PLATE_REACH + stageFoot, backgroundColor: groundColour }]} />
      <LinearGradient pointerEvents="none" colors={[groundColour, clear]} style={[styles.plateFade, { top: stageFoot }]} />
      <View style={[styles.nav, { borderBottomColor: withAlpha(heroText, 0.14) }]}>
        <View style={styles.mark}>
          <View style={styles.logo}><View style={styles.logoNoGap}>{renderLogo(30)}</View></View>
          <Text style={[styles.markText, { color: heroText }]} numberOfLines={1}>{letterName(name, "upper", nameCase)}</Text>
        </View>
      </View>
      <View style={photosOff ? styles.stageNoPhoto : styles.stage} onLayout={onStageLayout}>
        {photoUri ? (
          <TouchableOpacity
            activeOpacity={0.95}
            disabled={!onOpenPhoto}
            onPress={onOpenPhoto}
            accessibilityRole={onOpenPhoto ? "imagebutton" : "image"}
            accessibilityLabel={caption || tr("discover.page.featuredWork", { name })}
            style={styles.photo}
          >
            <HeroPhoto uri={photoUri} />
            {/* The photo melts into the satin on its left and at its foot. */}
            <LinearGradient colors={[groundColour, clear]} start={{ x: 0, y: 0 }} end={{ x: 0.42, y: 0 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <LinearGradient colors={[clear, groundColour]} start={{ x: 0, y: 0.62 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
          </TouchableOpacity>
        ) : null}
        <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel={name} pointerEvents="none">
          {script ? <Text style={withScriptRoom([styles.nameScript, { color: heroText }, pickedFace(styles.nameScript, pickedFont, { lines: [script], ownFamily: "Parisienne-Regular" })])} numberOfLines={1}>{script}</Text> : null}
          {width > 0 ? (
            <Text style={withScriptRoom([styles.nameCaps, { color: heroText, fontSize: capsSize, lineHeight: Math.round(capsSize * 1.02) }, pickedFace({ fontSize: capsSize }, pickedFont, { lines: spotlightCapsLines(caps, Math.max(0, width - 36)), ownFamily: "DMSerifDisplay-Regular" })])} numberOfLines={nameLines(caps, 2)} adjustsFontSizeToFit minimumFontScale={0.5}>
              {caps}
            </Text>
          ) : null}
          {tick ? <View style={styles.tick}>{tick}</View> : null}
        </View>
      </View>
      <View style={styles.feat}>
        {caption ? <Text style={[styles.look, { color: heroText }]} numberOfLines={1}>{caption}</Text> : null}
        <View style={styles.about}>{about}</View>
        {book ? <View style={styles.bookRow}>{book}</View> : null}
      </View>
      <View style={[styles.details, { borderTopColor: withAlpha(heroSub, 0.25) }]}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  untitled: { height: 1 },
  wrap: { width: "100%", paddingBottom: 8 },
  plate: { position: "absolute", left: 0, right: 0, top: -PLATE_REACH },
  plateFade: { position: "absolute", left: 0, right: 0, height: 180 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  mark: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  logo: { width: 30, height: 30 },
  // HeroLogo keeps 20pt under itself; taken back so it sits in the row.
  logoNoGap: { marginBottom: -20 },
  markText: { fontFamily: "Montserrat-Medium", fontSize: 9, letterSpacing: 2.8, flexShrink: 1 },
  block: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 1 },
  blockText: { fontFamily: "Montserrat-Medium", fontSize: 10, letterSpacing: 2.4 },
  stage: { height: 380 },
  // Room for the name alone (two lines of capitals under the script).
  stageNoPhoto: { height: 210 },
  photo: { position: "absolute", right: 0, top: 0, bottom: 0, width: "68%", overflow: "hidden" },
  name: { position: "absolute", left: 18, right: 18, bottom: 28 },
  // Parisienne's swashes reach past its line: a tall line, the room taken back.
  nameScript: { fontFamily: "Parisienne-Regular", fontSize: 54, lineHeight: 84, marginBottom: -26, marginLeft: 24, paddingHorizontal: 6 },
  nameCaps: { fontFamily: "DMSerifDisplay-Regular", letterSpacing: -0.4 },
  tick: { marginTop: 6 },
  feat: { paddingHorizontal: 18, marginTop: 6 },
  look: { fontFamily: "CormorantGaramond-MediumItalic", fontSize: 21, lineHeight: 28 },
  about: { marginTop: 4 },
  bookRow: { flexDirection: "row", marginTop: 14 },
  details: { alignItems: "center", marginTop: 20, paddingTop: 16, marginHorizontal: 18, borderTopWidth: StyleSheet.hairlineWidth },
  // Titles.
  titleWrap: { alignSelf: "stretch", marginBottom: 14 },
  titleScript: { fontFamily: "Parisienne-Regular", fontSize: 30, lineHeight: 48, marginBottom: -18, marginLeft: 12, paddingHorizontal: 4 },
  titleCaps: { fontFamily: "DMSerifDisplay-Regular", fontSize: 34, lineHeight: 38, letterSpacing: -0.2 },
  over: { fontFamily: "Montserrat-Medium", fontSize: 9, letterSpacing: 3, marginBottom: 8 },
  workLine: { fontFamily: "DMSerifDisplay-Regular", fontSize: 34, lineHeight: 40 },
  workItalic: { fontFamily: "CormorantGaramond-MediumItalic", fontSize: 38 },
  // The rail.
  frame: { aspectRatio: 4 / 5, overflow: "hidden" },
  chip: { position: "absolute", left: 8, top: 8, paddingHorizontal: 7, paddingVertical: 4, maxWidth: "80%" },
  chipText: { fontFamily: "Montserrat-Medium", fontSize: 8, letterSpacing: 1.8 },
  caption: { fontFamily: "CormorantGaramond-MediumItalic", fontSize: 21, lineHeight: 28, marginTop: 8 },
  priceRow: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 6, paddingTop: 7 },
  price: { fontFamily: "Montserrat-Medium", fontSize: 9.5, letterSpacing: 1.8 },
  count: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16 },
  countText: { fontFamily: "Montserrat-Medium", fontSize: 9, letterSpacing: 1.8 },
  countLine: { flex: 1, height: 1 },
  countFill: { height: 2, marginTop: -0.5 },
});
