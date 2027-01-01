// src/features/providers/heroes/ArcHero.tsx
//
// The Arc page style, after the Pixel Rebels site (@lizsks_s) the owner sent
// on 2026-12-09 (round two, 8.jpg). A plain page (barePage) with fine column
// lines down it (pagePattern 'columns'). The top (hero 'arcTop'): their name
// small beside a pill of section links, then huge in condensed capitals, a
// short line of what they do and where, and a row of their photos (circles
// and squares). The turning seal that sat in the middle of the row came out
// on 2026-12-09 (owner: "i dont like the circle spinny stuff").
// Titles (heading 'arcCaps') are condensed capitals, centred. Their work
// fans out in an arc of tilted photos (photoLayout 'arc'), services sit side
// by side like price plans (serviceLayout 'arcPlans'), the opening hours are
// a track of stops along a dotted line, policies are questions that open
// (policies 'arcQuestions'), and their name sits huge and faint at the very
// bottom of the page.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { Image } from "expo-image";
import { HeroPhoto } from "../HeroPhoto";
import { PagePattern } from "../pageParts";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { sectionLabel, type SectionTitles } from "../page/sectionTitles";
import { blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { antonFitSize, antonStackLine, antonWidth } from "./antonFit";
import type { WeeklyOpeningHoursDay } from "../../../services/AvailabilityService";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";

/** The ink that reads on their colour. */
export function arcOnAccent(accent: string): string {
  return isDarkColor(accent) ? "#FFFFFF" : "#121212";
}

/** How Arc's name is spaced: a little open, so the condensed capitals breathe (owner, 2026-12-09). */
export const ARC_NAME_SPACING = 1.5;

/** Line to line, as a share of the size: a little air between a two-line
 *  name's capitals (owner, 2026-12-10: "add a bit of space between long names
 *  or double line business names"). Was 0.94, which left 0.08 of the size. */
export const ARC_NAME_PITCH = 1.04;

/**
 * The name as Arc sets it: two lines when it has two words or more, as even
 * in width as they can be ("HALO" / "LASH"), at the size the wider line fits.
 */
export function arcNameLines(caps: string, width: number): { lines: string[]; size: number } {
  const words = caps.trim().split(/\s+/).filter(Boolean);
  const fit = (lines: readonly string[]) => antonFitSize(lines, width, 16, 84, ARC_NAME_SPACING);
  if (words.length < 2) return { lines: [words[0] ?? ""], size: fit([words[0] ?? ""]) };
  let best: string[] = [words.join(" ")];
  let widest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const wide = Math.max(antonWidth(lines[0]!, 1), antonWidth(lines[1]!, 1));
    if (wide < widest) { best = lines; widest = wide; }
  }
  return { lines: best, size: fit(best) };
}

/** The short line under the name: what they do, then where ("Lashes & brows. Based in Hackney."). */
export function arcLede(phrase: string, location: string): string {
  const place = location.trim();
  return [phrase.trim() ? `${phrase.trim()}.` : "", place ? tr("discover.page.glamBasedIn", { place }) : ""].filter(Boolean).join(" ");
}

/** The sections the pill links to in Branding's preview, where there's no page to jump to. */
const PREVIEW_TABS: readonly PageSectionKey[] = ["services", "policies", "reviews"];

export function ArcHero({
  pickedFont = null,
  name,
  phrase,
  location,
  accent,
  heroText,
  heroSub,
  photoUris,
  onOpenPhoto,
  tabs,
  sectionTitles,
  tick,
  details,
  photosOff = false,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  accent: string;
  heroText: string;
  heroSub: string;
  /** Up to four of their photos, for the row under the name. */
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  tabs?: readonly { key: PageSectionKey; onPress: () => void }[] | undefined;
  /** The provider's own section names, for the links. */
  sectionTitles?: SectionTitles | null | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** Branding → Your Photos switched off: no row of photos under the name. */
  photosOff?: boolean;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const caps = letterName(name, "upper", nameCase);
  // Room for the verified tick beside the last line.
  const { lines, size: ownSize } = arcNameLines(caps, Math.max(0, width - 32 - (tick ? 26 : 0)));
  // A picked font takes the room Anton was measured for.
  const size = pickedFitSize(ownSize, lines, pickedFont, "Anton-Regular");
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
        <Text style={[styles.barName, { color: heroText }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{caps}</Text>
        <View style={[styles.nav, { backgroundColor: withAlpha(heroText, 0.1) }]}>
          {shown.map(({ key, onPress }, index) => (
            <TouchableOpacity
              key={key}
              disabled={!onPress}
              onPress={onPress}
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="link"
              accessibilityLabel={tr("discover.page.goToA11y", { name: sectionLabel(sectionTitles, key) })}
              style={[styles.navItem, index === 0 && { backgroundColor: accent }]}
            >
              <Text style={[styles.navText, { color: index === 0 ? arcOnAccent(accent) : heroText }]}>{sectionLabel(sectionTitles, key)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0
          ? lines.map((line, index) => (
              <View key={line} style={styles.nameLine}>
                <Text style={withScriptRoom([styles.caps, { color: heroText }, antonStackLine(size, ARC_NAME_PITCH), pickedFaceOnly(pickedFont)])}>
                  {line}
                </Text>
                {tick && index === lines.length - 1 ? <View style={styles.tick}>{tick}</View> : null}
              </View>
            ))
          : null}
      </View>
      {lede ? <Text style={[styles.lede, { color: heroSub }]} numberOfLines={3}>{lede}</Text> : null}
      {photosOff ? null : (
        <View style={styles.strip}>
          {photo(0, true)}
          {photo(1, false)}
          {photo(2, false)}
          {photo(3, true)}
        </View>
      )}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** A section's title as Arc sets it: condensed capitals, centred. */
export function ArcTitle({ title, ink }: { title: string; ink: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={withScriptRoom([styles.title, { color: ink }])} numberOfLines={2}>{title.toUpperCase()}</Text>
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
export function ArcQuestions({ title, rows, ink, sub }: { title: string | null; rows: readonly ArcQuestion[]; ink: string; sub: string }) {
  const [open, setOpen] = useState<string | null>(rows[0]?.label ?? null);
  const line = withAlpha(ink, 0.25);
  return (
    <View style={styles.faq}>
      {title ? <Text style={withScriptRoom([styles.faqTitle, { color: ink }])} accessibilityRole="header">{title.toUpperCase()}</Text> : null}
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
  // As wide as the page, on one line.
  const size = antonFitSize([caps], width, 36, 96, -0.6);
  return (
    <View
      style={styles.ghost}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {width > 0 ? (
        // Anton's full line, so iOS doesn't cut the tops of the capitals
        // (owner, 2026-12-11), taking the same 1.12 of the size it always has.
        <Text style={[styles.ghostText, { color: withAlpha(ink, isDarkColor(ink) ? 0.08 : 0.1) }, antonStackLine(size, 1.12)]}>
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
  caps: { flexShrink: 1, fontFamily: "Anton-Regular", letterSpacing: ARC_NAME_SPACING, includeFontPadding: false },
  tick: { marginLeft: 6, marginBottom: 12 },
  lede: { marginTop: 14, marginLeft: "38%", paddingRight: 16, fontFamily: "Jost-Light", fontSize: 12, lineHeight: 17 },
  strip: { flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingVertical: 18, alignItems: "center" },
  cell: { flex: 1, aspectRatio: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  round: { borderRadius: 999 },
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
