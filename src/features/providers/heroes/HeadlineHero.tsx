// src/features/providers/heroes/HeadlineHero.tsx
//
// The Headline page style (pageStyles hero 'headlineTop', heading
// 'headlineCaps', serviceLayout 'headlineTable'), from the "POV: I designed
// your booking site" videos the owner sent on 2026-12-04 ("Stacy's NAILS.").
// The top reads like a magazine headline: the last word of the name enormous
// in Anton capitals with a full stop, the rest of the name written across it
// in a pen script in the accent, a small line of what they do "by
// appointment" over it, their About under it, and their chosen photos
// standing in squares along the foot of the top (squares, not arches: owner,
// 2026-12-08), drifting slowly sideways
// (owner: "let me get the images moving for headline, not the portfolio
// section"). Reduce Motion keeps them still.
//
// Anton is tall and iOS clips its letter tops when the line height is less
// than its ascent plus descent (Object, #924), so the capitals get the full
// line height and the room is taken back with negative margins.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type TextStyle,
} from "react-native";
import { HeroPhoto } from "../HeroPhoto";
import { antonWidth } from "./ObjectHero";
import { accentOnSheet, contrastRatio, isDarkColor } from "../../../constants/providerThemes";
import { neonHue } from "./ChromeHero";

const SOLID_HEX = /^#[0-9a-f]{6}$/i;
import type { PageSectionKey } from "../../../constants/pageStyles";
import { tr } from "../../../i18n";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";

/** The biggest the capitals are drawn. */
const CAPS_MAX = 150;
/** Anton's ascent plus descent, as a share of the size. */
const ANTON_LINE = 1.51;
/** Mrs Saint Delafield's letter width as a share of its size, with room to
 *  spare: measured in the browser at 0.26 to 0.37 ("Halo Lash &" 0.365), so a
 *  smaller guess ran a long name past the page and cut it off with "…". */
const SCRIPT_ADVANCE = 0.38;
/** Where the pen line starts across the capitals, as a share of the width. */
const SCRIPT_LEFT = 0.01;
/** Room each side of the pen line for its swashes. */
const SCRIPT_PAD = 6;
/** Its swashes reach well past its line, so it gets this much room each way. */
const SCRIPT_LINE = 1.6;

/** The name as Headline draws it: all but the last word in script, the last
 *  word in capitals with a full stop. A one-word name is all capitals. */
export function headlineName(name: string, nameCase: NameCase | null = null): { script: string; caps: string } {
  const upper = (text: string) => letterName(text, "upper", nameCase);
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { script: "", caps: `${upper(words[0] ?? "")}.` };
  const last = words[words.length - 1]!.replace(/[.!]+$/, "");
  return { script: words.slice(0, -1).join(" "), caps: `${upper(last)}.` };
}

/** The sizes the two parts are drawn at in a box `width` wide. */
export function headlineSizes(name: string, width: number, nameCase: NameCase | null = null): { capsSize: number; scriptSize: number } {
  const { script, caps } = headlineName(name, nameCase);
  const capsSize = Math.floor(Math.min(CAPS_MAX, width / Math.max(0.01, antonWidth(caps))));
  // Big, as in the video: the pen line about as tall as the capitals' top
  // half and nearly the page's width (user, 12-04: "needs to be bigger").
  const room = width * (1 - SCRIPT_LEFT) - SCRIPT_PAD * 2;
  const scriptFit = room / Math.max(1, script.length * SCRIPT_ADVANCE);
  const scriptSize = script ? Math.floor(Math.max(34, Math.min(capsSize * 0.85, scriptFit, 120))) : 0;
  return { capsSize, scriptSize };
}

/** "LASHES · BROWS" and the area as the line over the name:
 *  "LASHES & BROWS BY APPOINTMENT · HACKNEY, LONDON". */
export function headlineEyebrow(kicker: string, location: string): string {
  const what = kicker.split("·").map(part => part.trim()).filter(Boolean);
  const phrase = what.length > 1 ? `${what.slice(0, -1).join(", ")} & ${what[what.length - 1]}` : (what[0] ?? "");
  const place = location.trim();
  const lead = phrase ? tr("discover.page.byAppointmentWhat", { what: phrase }) : tr("discover.page.byAppointment");
  return [lead, place].filter(Boolean).join(" · ").toUpperCase();
}

/** Every photo is the same square (user, 12-04: "all the images ... the same
 *  size"; 12-08: "square instead of arches"). */
const PHOTO_SIZE = 140;
const PHOTO_GAP = 8;
/** How slowly the row drifts: milliseconds per point. */
const DRIFT_MS_PER_PT = 42;

/**
 * The chosen photos as squares along the foot of the top, drifting slowly to
 * the left in a loop: the row is drawn twice and slides one row's width, so
 * it never jumps. Fewer than four photos repeat to fill the row.
 */
function DriftingPhotos({
  uris,
  tint,
  name,
  onOpenPhoto,
}: {
  uris: readonly string[];
  tint: string;
  name: string;
  onOpenPhoto?: ((index: number) => void) | undefined;
}) {
  const [still, setStill] = useState(false);
  const shift = useRef(new Animated.Value(0)).current;
  // At least four photos a row, so the row is always wider than the page.
  const row = useMemo(() => {
    const out: { uri: string; index: number }[] = [];
    while (out.length < Math.max(4, uris.length)) out.push({ uri: uris[out.length % uris.length]!, index: out.length % uris.length });
    return out;
  }, [uris]);
  const segment = row.length * (PHOTO_SIZE + PHOTO_GAP);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => { if (live) setStill(reduce); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", reduce => setStill(reduce));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  useEffect(() => {
    if (still) { shift.setValue(0); return; }
    shift.setValue(0);
    const loop = Animated.loop(
      Animated.timing(shift, { toValue: -segment, duration: segment * DRIFT_MS_PER_PT, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }),
    );
    loop.start();
    return () => loop.stop();
  }, [segment, still, shift]);
  const photo = (item: { uri: string; index: number }, slot: number, copy: number) => (
    <TouchableOpacity
      key={`${copy}-${slot}`}
      activeOpacity={0.9}
      disabled={!onOpenPhoto}
      onPress={() => onOpenPhoto?.(item.index)}
      // Only the first copy of each photo is read out.
      accessibilityElementsHidden={copy > 0 || slot >= uris.length}
      importantForAccessibility={copy > 0 || slot >= uris.length ? "no-hide-descendants" : "auto"}
      accessibilityRole={onOpenPhoto ? "imagebutton" : "image"}
      accessibilityLabel={tr("discover.page.featuredWork", { name })}
      style={[styles.photo, { backgroundColor: tint }]}
    >
      <HeroPhoto uri={item.uri} />
    </TouchableOpacity>
  );
  return (
    <View style={styles.photoWindow}>
      <Animated.View style={[styles.photoRow, { transform: [{ translateX: shift }] }]}>
        {row.map((item, slot) => photo(item, slot, 0))}
        {row.map((item, slot) => photo(item, slot, 1))}
      </Animated.View>
    </View>
  );
}

export function HeadlineHero({
  name,
  kicker,
  location,
  accent,
  groundColour,
  heroText,
  heroSub,
  photoUris,
  onOpenPhoto,
  pickedNameStyle,
  renderLogo,
  tick,
  about,
  details,
  onBookNow,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  accent: string;
  /** The colour behind the top, so the script's accent is moved until it reads on it. */
  groundColour: string;
  heroText: string;
  heroSub: string;
  /** Their chosen photos (up to four), drawn as drifting squares. */
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** The Business Name Font they picked, which replaces the capitals' Anton. */
  pickedNameStyle: TextStyle | null;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  about: React.ReactNode;
  details: React.ReactNode;
  /** Jumps to Services; left out for a link-only provider, and then there's no Book. */
  onBookNow?: (() => void) | undefined;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { script, caps } = headlineName(name, nameCase);
  const { capsSize, scriptSize } = headlineSizes(name, width, nameCase);
  // The pen line in the accent where it reads on the top. Over a dark top
  // the capitals are white, so a pale accent would melt into them: the
  // accent's own hue made vivid instead, like the red pen in the video.
  const scriptColour = headlineScriptColour(accent, groundColour);
  const capsLine = Math.ceil(capsSize * ANTON_LINE);
  const scriptLine = Math.ceil(scriptSize * SCRIPT_LINE);
  const eyebrow = headlineEyebrow(kicker, location);
  const uris = photoUris.slice(0, 4);
  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.logo}><View style={styles.logoNoGap}>{renderLogo(38)}</View></View>
        {onBookNow ? (
          <TouchableOpacity
            onPress={onBookNow}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={tr("discover.page.bookNowGoToServices")}
            style={[styles.book, { backgroundColor: heroText }]}
          >
            <Text style={[styles.bookText, { color: groundColour }]}>{tr("discover.page.book")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {eyebrow ? <Text style={[styles.eyebrow, { color: heroSub }]} numberOfLines={2}>{eyebrow}</Text> : null}
      <View style={styles.name} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0 ? (
          <>
            <Text
              style={withScriptRoom([
                styles.caps,
                { color: heroText, fontSize: capsSize, lineHeight: capsLine, marginTop: -Math.round(capsSize * 0.36), marginBottom: -Math.round(capsSize * 0.3) },
                pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null,
              ])}
              numberOfLines={1}
            >
              {caps}
            </Text>
            {script ? (
              <Text
                style={[
                  styles.script,
                  { color: scriptColour, fontSize: scriptSize, lineHeight: scriptLine, top: Math.round(capsSize * 0.24) - Math.round(scriptLine * 0.2), left: Math.round(width * SCRIPT_LEFT) },
                ]}
                numberOfLines={1}
              >
                {script}
              </Text>
            ) : null}
          </>
        ) : null}
      </View>
      {tick ? <View style={styles.tick}>{tick}</View> : null}
      <View style={styles.about}>{about}</View>
      <View style={styles.details}>{details}</View>
      {uris.length > 0 ? <DriftingPhotos uris={uris} tint={heroSub} name={name} onOpenPhoto={onOpenPhoto} /> : null}
    </View>
  );
}

/** A section's title as Headline sets it: in capitals with a full stop.
 *  A Custom section's own name stands in. */
export function headlineTitle(title: string): string {
  return `${title.trim().replace(/[.!]+$/, "").toUpperCase()}.`;
}

/** The pen line's colour: the accent where it reads on the ground; over a
 *  dark ground, where the capitals are white and a pale accent would melt
 *  into them, the accent's own hue made vivid, like the red pen in the video. */
export function headlineScriptColour(accent: string, ground: string): string {
  if (!SOLID_HEX.test(accent) || !SOLID_HEX.test(ground)) return accent;
  if (contrastRatio(accent, ground) >= 3) return accent;
  return isDarkColor(ground) ? neonHue(accent, 0.62) : accentOnSheet(accent, ground, 3);
}

/** The pen colour for a section title: the name's pen colour, unless it's
 *  too close to the capitals' ink it crosses (a black accent on black caps
 *  vanished), then the accent's own hue at a middle lightness. */
export function headlinePenColour(accent: string, ground: string, ink: string): string {
  const pen = headlineScriptColour(accent, ground);
  if (!SOLID_HEX.test(pen) || !SOLID_HEX.test(ink) || contrastRatio(pen, ink) >= 2.5) return pen;
  return neonHue(accent, isDarkColor(ground) ? 0.62 : 0.45);
}

/** The word written across each section's capitals, as the name has one
 *  (user, 12-04). A Custom section has none: its own name is the title. */
export const HEADLINE_SCRIPT_WORDS: Record<PageSectionKey, string> = {
  about: "meet me",
  services: "the menu",
  policies: "the rules",
  reviews: "loved",
  hours: "open",
  contact: "say hi",
  info: "good to know",
  portfolio: "the work",
  specialities: "my loves",
  policyPages: "in full",
  keyInfo: "the details",
  faq: "you asked",
  aftercare: "after",
  custom: "",
  disclaimer: "please note",
};

/** Headline's section title: an accent dash, the title in Anton capitals with
 *  a full stop, and a word in the pen script written across them. */
export function HeadlineTitle({
  section,
  custom,
  title,
  ink,
  accent,
  ground,
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title ("Services"), which screen readers hear. */
  title: string;
  ink: string;
  accent: string;
  /** The page's colour, which the pen line has to read on. */
  ground: string;
}) {
  const word = custom ? "" : HEADLINE_SCRIPT_WORDS[section];
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleRow}>
      <View style={[styles.titleDash, { backgroundColor: accent }]} />
      <View style={styles.titleWords}>
        <Text style={[styles.titleCaps, { color: ink }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {headlineTitle(title)}
        </Text>
        {word ? (
          // A halo in the page colour lifts the thin pen line off the black
          // capitals it crosses (user, 12-04: "can't really see it").
          <Text style={[styles.titleScript, { color: headlinePenColour(accent, ground, ink), textShadowColor: ground }]}>
            {word}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingTop: 4, paddingBottom: 0, overflow: "hidden" },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, minHeight: 38 },
  logo: { width: 38, height: 38 },
  // HeroLogo keeps 20pt under itself; taken back so it sits in the row.
  logoNoGap: { marginBottom: -20 },
  book: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  bookText: { fontFamily: "Montserrat-Medium", fontSize: 12, letterSpacing: 0.6 },
  eyebrow: { fontFamily: "Montserrat-Medium", fontSize: 9, lineHeight: 14, letterSpacing: 2.6, textAlign: "center", marginTop: 30, paddingHorizontal: 18 },
  // The room the capitals' negative margins take back, given here so the
  // script's swashes clear the line above.
  name: { alignSelf: "stretch", marginHorizontal: 18, paddingTop: 44, paddingBottom: 6 },
  caps: { fontFamily: "Anton-Regular", letterSpacing: -0.5, textAlign: "center", includeFontPadding: false },
  // In front of the capitals, which it crosses, tilted like a pen line.
  script: {
    position: "absolute",
    fontFamily: "MrsSaintDelafield-Regular",
    paddingHorizontal: SCRIPT_PAD,
    zIndex: 1,
    includeFontPadding: false,
    transform: [{ rotate: "-7deg" }],
  },
  tick: { alignItems: "center", marginTop: 6 },
  // Section titles: room above for the pen line's swashes.
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14, paddingTop: 22 },
  titleDash: { width: 18, height: 3 },
  titleWords: { flexShrink: 1 },
  // Tall, thin condensed capitals (user, 2026-12-09: "longer and thinner"
  // than the heavy Anton they started in).
  titleCaps: { fontFamily: "LeagueGothic-Regular", fontSize: 58, lineHeight: 66, marginTop: -6, marginBottom: -8, letterSpacing: 0.6, includeFontPadding: false },
  titleScript: {
    position: "absolute",
    left: 18,
    // Half over the capitals, half above them, so the pen line reads.
    top: -42,
    // Its own width, and no line limit: the capitals' box cut "the menu" off at "the m…".
    width: 320,
    fontFamily: "MrsSaintDelafield-Regular",
    fontSize: 60,
    lineHeight: 96,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 5,
    paddingHorizontal: 10,
    includeFontPadding: false,
    transform: [{ rotate: "-7deg" }],
  },
  about: { paddingHorizontal: 34, marginTop: 14, alignItems: "center" },
  details: { alignItems: "center", marginTop: 12, paddingHorizontal: 18 },
  // The squares stand on the foot of the top.
  photoWindow: { marginTop: 24, height: PHOTO_SIZE, overflow: "hidden" },
  photoRow: { flexDirection: "row", alignItems: "flex-end", height: "100%", gap: PHOTO_GAP, paddingLeft: PHOTO_GAP },
  photo: { width: PHOTO_SIZE, height: PHOTO_SIZE, overflow: "hidden" },
});
