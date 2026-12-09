// src/features/providers/heroes/ArcHero.tsx
//
// The Arc page style, after the Pixel Rebels site (@lizsks_s) the owner sent
// on 2026-12-09 (round two, 8.jpg). A plain page (barePage) with fine column
// lines down it (pagePattern 'columns'). The top (hero 'arcTop'): their name
// small beside a pill of section links, then huge in condensed capitals, a
// short line of what they do and where, and a row of their photos (circles
// and squares) round a slowly turning seal that jumps to the services.
// Titles (heading 'arcCaps') are condensed capitals, centred. Their work
// fans out in an arc of tilted photos (photoLayout 'arc'), services sit side
// by side like price plans (serviceLayout 'arcPlans'), the opening hours are
// a track of stops along a dotted line, policies are questions that open
// (policies 'arcQuestions'), and their name sits huge and faint at the very
// bottom of the page.

import React, { useEffect, useId, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { Image } from "expo-image";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, Path, Text as SvgText, TextPath } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import { PagePattern } from "../pageParts";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import type { WeeklyOpeningHoursDay } from "../../../services/AvailabilityService";

/** The ink that reads on their colour. */
export function arcOnAccent(accent: string): string {
  return isDarkColor(accent) ? "#FFFFFF" : "#121212";
}

/**
 * The name as Arc sets it: two lines when it has two words or more, as even
 * as they can be ("HALO" / "LASH"), at the size that fits the longer line.
 */
export function arcNameLines(caps: string, width: number): { lines: string[]; size: number } {
  const words = caps.trim().split(/\s+/).filter(Boolean);
  // Anton's capitals run about 0.46 of the size wide.
  const fit = (line: string) => Math.max(40, Math.min(84, Math.floor(width / (Math.max(1, line.length) * 0.46))));
  if (words.length < 2) return { lines: [words[0] ?? ""], size: fit(words[0] ?? "") };
  let best: string[] = [words.join(" ")];
  let longest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const length = Math.max(lines[0]!.length, lines[1]!.length);
    if (length < longest) { best = lines; longest = length; }
  }
  return { lines: best, size: fit(best[0]!.length >= best[1]!.length ? best[0]! : best[1]!) };
}

/** The short line under the name: what they do, then where ("Lashes & brows. Based in Hackney."). */
export function arcLede(phrase: string, location: string): string {
  const place = location.trim();
  return [phrase.trim() ? `${phrase.trim()}.` : "", place ? tr("discover.page.glamBasedIn", { place }) : ""].filter(Boolean).join(" ");
}

/** The sections the pill links to in Branding's preview, where there's no page to jump to. */
const PREVIEW_TABS: readonly PageSectionKey[] = ["services", "policies", "reviews"];

export function ArcHero({
  name,
  phrase,
  location,
  accent,
  heroText,
  heroSub,
  photoUris,
  onOpenPhoto,
  tabs,
  onBookNow,
  tick,
  details,
}: {
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  accent: string;
  heroText: string;
  heroSub: string;
  /** Up to four of their photos, for the row round the seal. */
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  tabs?: readonly { key: PageSectionKey; onPress: () => void }[] | undefined;
  /** Jumps to Services; left out on a link-only page, and then the seal is still. */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const caps = letterName(name, "upper", nameCase);
  const { lines, size } = arcNameLines(caps, Math.max(0, width - 32));
  const shown = tabs ?? PREVIEW_TABS.map(key => ({ key, onPress: undefined }));
  const lede = arcLede(phrase, location);
  const placeholder = withAlpha(heroText, 0.1);
  const photo = (index: number, round: boolean) => {
    const uri = photoUris[index];
    return (
      <TouchableOpacity
        key={`photo-${index}`}
        activeOpacity={0.9}
        disabled={!uri || !onOpenPhoto}
        onPress={() => onOpenPhoto?.(index)}
        accessibilityRole={uri ? "imagebutton" : undefined}
        accessibilityLabel={uri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={[styles.cell, round && styles.round, { backgroundColor: placeholder }]}
      >
        {uri ? <HeroPhoto uri={uri} /> : null}
      </TouchableOpacity>
    );
  };
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {/* The page's column lines run on up through the top. */}
      <PagePattern pattern="columns" accent={accent} onDark={!isDarkColor(heroText)} />
      <View style={styles.bar}>
        <Text style={[styles.barName, { color: heroText }]} numberOfLines={1}>{caps}</Text>
        <View style={[styles.nav, { backgroundColor: withAlpha(heroText, 0.1) }]}>
          {shown.map(({ key, onPress }, index) => (
            <TouchableOpacity
              key={key}
              disabled={!onPress}
              onPress={onPress}
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="link"
              accessibilityLabel={tr("discover.page.goToA11y", { name: PAGE_SECTION_TITLES[key] })}
              style={[styles.navItem, index === 0 && { backgroundColor: accent }]}
            >
              <Text style={[styles.navText, { color: index === 0 ? arcOnAccent(accent) : heroText }]}>{PAGE_SECTION_TITLES[key]}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0
          ? lines.map((line, index) => (
              <View key={line} style={styles.nameLine}>
                <Text style={[styles.caps, { color: heroText, fontSize: size, lineHeight: Math.round(size * 1.08), marginBottom: -Math.round(size * 0.14) }]} numberOfLines={1}>
                  {line}
                </Text>
                {tick && index === lines.length - 1 ? <View style={styles.tick}>{tick}</View> : null}
              </View>
            ))
          : null}
      </View>
      {lede ? <Text style={[styles.lede, { color: heroSub }]} numberOfLines={3}>{lede}</Text> : null}
      <View style={styles.strip}>
        {photo(0, true)}
        {photo(1, false)}
        <ArcSeal accent={accent} ink={heroText} onPress={onBookNow} />
        {photo(2, false)}
        {photo(3, true)}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** The seal: "Book a treatment" round a ring that turns slowly, an arrow in their colour in the middle. */
export function ArcSeal({ accent, ink, onPress }: { accent: string; ink: string; onPress?: (() => void) | undefined }) {
  const still = useReducedMotion();
  const turn = useSharedValue(0);
  const id = `arc-seal-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  useEffect(() => {
    if (still) return;
    turn.value = withRepeat(withTiming(360, { duration: 14000, easing: Easing.linear }), -1, false);
  }, [still, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const words = tr("discover.page.bookATreatment");
  const ring = `${words.toUpperCase()} · ${words.toUpperCase()} · `;
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={words}
      style={styles.cell}
    >
      <Animated.View style={[StyleSheet.absoluteFill, spin]} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <Path id={id} d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" />
          </Defs>
          <SvgText fill={ink} fontSize={arcSealSize(ring)} fontFamily="Montserrat-Medium" letterSpacing={0.8}>
            <TextPath href={`#${id}`}>{ring}</TextPath>
          </SvgText>
        </Svg>
      </Animated.View>
      <View style={styles.sealMiddle} pointerEvents="none">
        <Ionicons name="arrow-up" size={22} color={accent} style={styles.sealArrow} />
      </View>
    </TouchableOpacity>
  );
}

/** The seal's lettering size, so its words go once round the ring (37 units across, in a 100 box) without meeting. */
export function arcSealSize(ring: string): number {
  const round = 2 * Math.PI * 37;
  // Montserrat's capitals and spaces average about 0.66 of the size, plus the spacing.
  return Math.max(6, Math.min(10.5, Math.floor(((round / Math.max(1, ring.length)) - 0.8) / 0.66 * 10) / 10));
}

/** A section's title as Arc sets it: condensed capitals, centred. */
export function ArcTitle({ title, ink }: { title: string; ink: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={[styles.title, { color: ink }]} numberOfLines={2}>{title.toUpperCase()}</Text>
    </View>
  );
}

/** Most photos the arc fans out. */
export const ARC_PHOTO_LIMIT = 7;

/**
 * Where each photo of the arc sits: along a wide circle's top, tilted to
 * follow it, the middle one highest and upright.
 */
export function arcPhotoPlaces(count: number, width: number): { left: number; top: number; angle: number; size: { width: number; height: number } }[] {
  const n = Math.max(0, Math.min(ARC_PHOTO_LIMIT, count));
  if (n === 0 || width <= 0) return [];
  const photoWidth = Math.min(72, Math.floor(width / 6.4));
  const photoHeight = Math.round(photoWidth * 1.22);
  const spread = n === 1 ? 0 : Math.min(72, 16 * (n - 1)); // degrees, end to end
  const radius = width * 0.62;
  const centreX = width / 2;
  const centreY = radius + 8;
  return Array.from({ length: n }, (_, index) => {
    const angle = n === 1 ? 0 : -spread / 2 + (spread * index) / (n - 1);
    const rad = (angle * Math.PI) / 180;
    return {
      left: Math.round(centreX + radius * Math.sin(rad) - photoWidth / 2),
      top: Math.round(centreY - radius * Math.cos(rad)),
      angle,
      size: { width: photoWidth, height: photoHeight },
    };
  });
}

/** The arc of their work: tilted photos fanned along a curve. */
export function ArcPhotoArc({
  uris,
  captions,
  onOpen,
}: {
  uris: readonly string[];
  captions: readonly string[];
  onOpen?: ((index: number) => void) | undefined;
}) {
  const [width, setWidth] = useState(0);
  const places = arcPhotoPlaces(uris.length, width);
  const height = places.length > 0
    ? Math.max(...places.map(place => place.top + place.size.height)) + 14
    : 140;
  return (
    <View style={[styles.arc, { height }]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {places.map((place, index) => (
        <TouchableOpacity
          key={uris[index]}
          activeOpacity={0.9}
          disabled={!onOpen}
          onPress={() => onOpen?.(index)}
          accessibilityRole="imagebutton"
          accessibilityLabel={captions[index] || `Portfolio photo ${index + 1}`}
          style={[styles.arcPhoto, place.size, { left: place.left, top: place.top, transform: [{ rotate: `${place.angle}deg` }] }]}
        >
          <Image source={{ uri: uris[index]! }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** A day's short name for the track ("MON"). */
export function arcDay(label: string): string {
  return label.trim().slice(0, 3).toUpperCase();
}

/**
 * The opening hours as Arc's track: each day a stop along a dotted line,
 * its short name over it in their colour (soft when closed), its hours under.
 */
export function ArcHoursTrack({
  days,
  ink,
  sub,
  accent,
  closedLabel,
}: {
  days: readonly WeeklyOpeningHoursDay[];
  ink: string;
  sub: string;
  accent: string;
  closedLabel: string;
}) {
  const dots = withAlpha(ink, 0.22);
  return (
    <View
      accessible
      accessibilityLabel={days.map(day => `${day.label} ${day.isOpen && day.hours ? day.hours : closedLabel}`).join(", ")}
    >
      <View style={styles.trackRow}>
        {days.map(day => (
          <Text key={`d-${day.dayOfWeek}`} style={[styles.trackDay, { color: day.isOpen ? accent : withAlpha(sub, 0.7) }]}>{arcDay(day.label)}</Text>
        ))}
      </View>
      <View style={styles.track}>
        <View style={styles.trackDots} pointerEvents="none">
          {Array.from({ length: 40 }, (_, index) => (
            <View key={index} style={[styles.trackDot, { backgroundColor: dots }]} />
          ))}
        </View>
        <View style={styles.trackRow}>
          {days.map(day => (
            <View key={`s-${day.dayOfWeek}`} style={styles.trackCell}>
              <View style={[styles.stop, day.isOpen ? { backgroundColor: accent } : { borderWidth: 1.5, borderColor: withAlpha(sub, 0.6), backgroundColor: "transparent" }]} />
            </View>
          ))}
        </View>
      </View>
      <View style={styles.trackRow}>
        {days.map(day => (
          <Text key={`h-${day.dayOfWeek}`} style={[styles.trackHours, { color: sub }]} numberOfLines={4}>
            {day.isOpen && day.hours ? day.hours.replace(/\s*-\s*/, "\n") : closedLabel}
          </Text>
        ))}
      </View>
    </View>
  );
}

export interface ArcQuestion {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
}

/**
 * Arc's policies: the section's name big on the left, each policy a line in
 * condensed capitals that opens to its words, the first one open.
 */
export function ArcQuestions({ title, rows, ink, sub }: { title: string; rows: readonly ArcQuestion[]; ink: string; sub: string }) {
  const [open, setOpen] = useState<string | null>(rows[0]?.label ?? null);
  const line = withAlpha(ink, 0.25);
  return (
    <View style={styles.faq}>
      <Text style={[styles.faqTitle, { color: ink }]} accessibilityRole="header">{title.toUpperCase()}</Text>
      <View style={styles.faqRows}>
        {rows.map(row => {
          const isOpen = open === row.label;
          return (
            <TouchableOpacity
              key={row.label}
              activeOpacity={0.75}
              onPress={() => setOpen(isOpen ? null : row.label)}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              style={[styles.faqRow, { borderBottomColor: line }]}
            >
              <View style={styles.faqHead}>
                <Text style={[styles.faqLabel, { color: ink }]}>{row.label.toUpperCase()}</Text>
                <Text style={[styles.faqSign, { color: ink }]}>{isOpen ? "–" : "+"}</Text>
              </View>
              {isOpen ? (
                <>
                  <Text style={[styles.faqText, { color: sub }]}>{row.value}</Text>
                  {row.notes?.map(note => <Text key={note} style={[styles.faqText, { color: sub }]}>{note}</Text>)}
                </>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/** Their name huge and faint at the very bottom of the page, cut by its edges. */
export function ArcGhostName({ name, ink }: { name: string; ink: string }) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const caps = letterName(name, "upper", nameCase);
  // As wide as the page, on one line: Anton's capitals run about 0.46 of the size wide.
  const size = Math.max(36, Math.min(96, Math.floor(width / (Math.max(1, caps.length) * 0.46))));
  return (
    <View
      style={styles.ghost}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {width > 0 ? (
        <Text style={[styles.ghostText, { color: withAlpha(ink, isDarkColor(ink) ? 0.08 : 0.1), fontSize: size, lineHeight: Math.round(size * 1.12) }]}>
          {caps}
        </Text>
      ) : null}
    </View>
  );
}

/** The plan cards' ground: white on a light page, a step up from the page on a dark one. */
export function arcCardColour(page: string): string {
  return isDarkColor(page) ? blend(page, "#FFFFFF", 0.04) : "#FFFFFF";
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingTop: 6 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, gap: 10 },
  barName: { flexShrink: 1, fontFamily: "Anton-Regular", fontSize: 13, lineHeight: 20, letterSpacing: 0.2 },
  nav: { flexDirection: "row", gap: 2, borderRadius: 999, padding: 3 },
  navItem: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  navText: { fontFamily: "Montserrat-Medium", fontSize: 10.5 },
  name: { paddingHorizontal: 16, paddingTop: 18 },
  nameLine: { flexDirection: "row", alignItems: "flex-end" },
  caps: { fontFamily: "Anton-Regular", letterSpacing: -0.4, includeFontPadding: false },
  tick: { marginLeft: 6, marginBottom: 18 },
  lede: { marginTop: 14, marginLeft: "38%", paddingRight: 16, fontFamily: "Jost-Light", fontSize: 12, lineHeight: 17 },
  strip: { flexDirection: "row", gap: 4, paddingHorizontal: 16, paddingVertical: 18, alignItems: "center" },
  cell: { flex: 1, aspectRatio: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  round: { borderRadius: 999 },
  sealMiddle: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  sealArrow: { transform: [{ rotate: "45deg" }] },
  details: { paddingHorizontal: 16, alignItems: "flex-start" },
  titleWrap: { alignItems: "center", paddingBottom: 14 },
  title: { fontFamily: "Anton-Regular", fontSize: 36, lineHeight: 44, textAlign: "center", letterSpacing: 0.2, includeFontPadding: false },
  arc: { position: "relative", marginBottom: 6 },
  arcPhoto: { position: "absolute", borderRadius: 7, overflow: "hidden", shadowColor: "#000000", shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  trackRow: { flexDirection: "row" },
  trackDay: { flex: 1, fontFamily: "Anton-Regular", fontSize: 19, lineHeight: 26, textAlign: "center" },
  track: { height: 18, justifyContent: "center", marginVertical: 6 },
  trackDots: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", overflow: "hidden" },
  trackDot: { width: 6, height: 6, borderRadius: 3 },
  trackCell: { flex: 1, alignItems: "center" },
  stop: { width: 15, height: 15, borderRadius: 8 },
  trackHours: { flex: 1, fontFamily: "Jost-Light", fontSize: 10, lineHeight: 13, textAlign: "center", paddingHorizontal: 1 },
  faq: { flexDirection: "row", gap: 12 },
  faqTitle: { width: 108, fontFamily: "Anton-Regular", fontSize: 26, lineHeight: 32 },
  faqRows: { flex: 1 },
  faqRow: { paddingVertical: 10, borderBottomWidth: 1 },
  faqHead: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  faqLabel: { flex: 1, fontFamily: "Anton-Regular", fontSize: 14, lineHeight: 19 },
  faqSign: { fontFamily: "Montserrat-Medium", fontSize: 16, lineHeight: 19 },
  faqText: { fontFamily: "Jost-Light", fontSize: 12, lineHeight: 17, marginTop: 5 },
  ghost: { overflow: "hidden", alignItems: "center", paddingTop: 30, paddingBottom: 4, marginHorizontal: -12 },
  ghostText: { fontFamily: "Anton-Regular", letterSpacing: -0.6, includeFontPadding: false },
});
