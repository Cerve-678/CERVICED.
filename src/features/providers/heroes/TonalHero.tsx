// src/features/providers/heroes/TonalHero.tsx
//
// The Tonal page style, after rhodeskin.com (looked at on 2026-12-11 at phone
// width; mockup .claude/handoffs/tonal/Tonal.html, picked whole: "build").
// A plain page (barePage) in the provider's own page colour, where every part
// sits on its own soft rounded card and one colour does all the words: their
// colour as the ink, a pale wash of it as the cards (`tonalColours`).
//
// The top (hero 'tonalTop'): the name as a heavy lowercase wordmark on its own
// card, dots counting their top photos, then a card with the photos (they
// move on by themselves, and swipe; still under Reduce Motion), what they do
// and where in bold lowercase, and an outlined Book pill.
// Titles (heading 'tonalLower') are bold lowercase, centred ("the menu").
// The menu (serviceLayout 'tonalCards') is one card per service, swiped
// across: the category as the big lowercase word, the photo, the name in
// capitals with the price, and a full-width pill that books it (button
// 'tonalPill'). Their work (photoLayout 'tonalLooks') sits on a card under
// "looks by {name}" with a track and two round arrows. Their About is a card
// with their portrait and its first sentence big; the policies (policies
// 'tonalRows') are ruled lowercase rows that open. The page ends on a card
// with the hours, the ways in and the area in columns, a Message box, and
// the name very big, cut off at the card's foot (the flag `tonalPage`).

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import type { OpeningHoursRun } from "../page/groupOpeningHours";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFace } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** The faces: a heavy grotesque for the wordmark and the big words (rhode's
 *  Rektorat Heavy), a bold sans for the titles, a plain sans for the labels. */
export const TONAL_WORD = "BricolageGrotesque-ExtraBold";
export const TONAL_TITLE = "Manrope-Bold";
export const TONAL_LABEL = "HankenGrotesk-Medium";

/** rhode's cards: softly rounded, a step in from the page's sides. */
export const TONAL_RADIUS = 12;

export interface TonalColours {
  /** The pale wash every part sits on. */
  card: string;
  /** Every word, the outlines of the pills and the open policy row. */
  ink: string;
  /** The closed policy rows. */
  soft: string;
  /** The dots that aren't the current one, and the track. */
  faint: string;
  /** The fine rules between rows. */
  rule: string;
  /** The round "swipe" badge and the Message box: the page itself on a light page. */
  chip: string;
}

/**
 * Tonal's colours from the provider's accent and page. rhode uses one warm
 * grey for every word on a white page, with its cards a pale wash of that
 * grey; here the provider's colour is the ink, moved until it reads at 4.5:1
 * on the card, and the cards are a small step from the page towards it.
 */
export function tonalColours(accent: string, page: string, ownCard?: string | null): TonalColours {
  const dark = isDarkColor(page);
  let card = blend(page, accent, dark ? 0.12 : 0.09);
  // A white accent on a white page (or black on black) would leave the cards
  // invisible: step them from the page instead.
  if (contrastRatio(card, page) < 1.06) card = blend(page, dark ? "#FFFFFF" : "#000000", dark ? 0.08 : 0.06);
  // Make-your-own colours: the cards are their card colour (colourParts.spreadsColoursByRole).
  if (ownCard) card = ownCard;
  const ink = accentOnSheet(accent, card, 4.5);
  const softCandidate = blend(ink, card, 0.3);
  const soft = contrastRatio(softCandidate, card) >= 3 ? softCandidate : ink;
  return {
    card,
    ink,
    soft,
    faint: blend(ink, card, 0.6),
    rule: blend(ink, card, 0.62),
    chip: dark ? blend(card, "#FFFFFF", 0.08) : page,
  };
}

/** rhode sets everything in lowercase. */
function lower(text: string): string {
  return text.toLowerCase();
}

/** "LASHES · BROWS" → "lashes & brows". */
function kickerWords(kicker: string): string {
  const parts = kicker.split("·").map(part => part.trim().toLowerCase()).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1]}`;
}

/** The top card's bold line: "lashes & brows in hackney". */
export function tonalHeadline(kicker: string, location: string): string {
  const what = kickerWords(kicker);
  const place = location.trim();
  if (what && place) return lower(tr("discover.page.tonalWhatWhere", { what, place }));
  return lower(what || place);
}

/** "Amara Lash Studio" → "Amara": the looks' title and the Message pill use their first name. */
export function tonalFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/** A soft rounded card in the wash. */
export function TonalCard({ colour, style, children }: { colour: string; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return <View style={[styles.card, { backgroundColor: colour }, style]}>{children}</View>;
}

/** An outlined pill in capitals, rhode's only button. */
export function TonalPill({
  label,
  ink,
  onPress,
  a11y,
  wide = false,
  disabled = false,
}: {
  label: string;
  ink: string;
  onPress?: (() => void) | undefined;
  a11y?: string;
  wide?: boolean;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || !onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      style={[styles.pill, wide && styles.pillWide, { borderColor: ink }]}
    >
      <Text style={[styles.pillText, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {label.toUpperCase()}
      </Text>
    </TouchableOpacity>
  );
}

/** The row of dots that counts the photos or the cards, the current one bigger and in the ink. */
export function TonalDots({ count, index, colours }: { count: number; index: number; colours: Pick<TonalColours, "ink" | "faint"> }) {
  if (count < 2) return null;
  return (
    <View style={styles.dots} accessible accessibilityLabel={`${index + 1} / ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === index ? [styles.dotOn, { backgroundColor: colours.ink }] : { backgroundColor: colours.faint }]} />
      ))}
    </View>
  );
}

/** Which card a sideways list has come to rest on. */
function restingIndex(event: NativeSyntheticEvent<NativeScrollEvent>, step: number, count: number): number {
  if (step <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(event.nativeEvent.contentOffset.x / step)));
}

const PHOTO_HEIGHT = 300;

/** How long each top photo shows before the next slides in. */
export const TONAL_PHOTO_HOLD_MS = 3500;
/** How long the slide back round to the first photo gets to finish. */
export const TONAL_PHOTO_SETTLE_MS = 600;

/**
 * The top photos, sliding on to the next by themselves (owner, 2026-12-20:
 * "should go through pictures"). They still swipe, and wait while a finger is
 * on them. A copy of the first photo follows the last, so going round keeps
 * moving forward: once the copy is showing, the row jumps to the real first
 * one unseen. Under Reduce Motion they only move when swiped.
 */
function TonalTopPhotos({
  uris,
  name,
  onIndex,
  onOpen,
}: {
  uris: readonly string[];
  name: string;
  /** Which photo is showing, for the dots. */
  onIndex: (index: number) => void;
  onOpen?: ((index: number) => void) | undefined;
}) {
  const still = useReducedMotion();
  const list = useRef<FlatList<string>>(null);
  const [width, setWidth] = useState(0);
  const [slide, setSlide] = useState(0);
  const [held, setHeld] = useState(false);
  const count = uris.length;
  const turning = count > 1 && !still;
  const slides = turning ? [...uris, uris[0]!] : uris;
  const onLayout = useCallback((e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width)), []);

  useEffect(() => { onIndex(count > 0 ? slide % count : 0); }, [slide, count, onIndex]);

  useEffect(() => {
    if (!turning || held || width <= 0) return;
    if (slide >= count) {
      const back = setTimeout(() => {
        list.current?.scrollToOffset({ offset: 0, animated: false });
        setSlide(0);
      }, TONAL_PHOTO_SETTLE_MS);
      return () => clearTimeout(back);
    }
    const timer = setInterval(() => list.current?.scrollToOffset({ offset: (slide + 1) * width, animated: true }), TONAL_PHOTO_HOLD_MS);
    return () => clearInterval(timer);
  }, [turning, held, width, slide, count]);

  return (
    <View style={styles.heroPhotos} onLayout={onLayout}>
      {width > 0 ? (
        <FlatList
          ref={list}
          testID="tonal-top-photos"
          data={slides}
          horizontal
          pagingEnabled
          keyExtractor={(uri, index) => `${index}-${uri}`}
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          scrollEventThrottle={16}
          onScroll={e => setSlide(restingIndex(e, width, slides.length))}
          onScrollBeginDrag={() => setHeld(true)}
          onScrollEndDrag={() => setHeld(false)}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              activeOpacity={0.95}
              disabled={!onOpen}
              onPress={onOpen ? () => onOpen(index % count) : undefined}
              accessible={index < count}
              accessibilityRole="imagebutton"
              accessibilityLabel={tr("discover.page.featuredWork", { name })}
              style={{ width, height: PHOTO_HEIGHT }}
            >
              <HeroPhoto uri={item} />
            </TouchableOpacity>
          )}
        />
      ) : null}
    </View>
  );
}

export function TonalHero({
  pickedFont = null,
  name,
  kicker,
  location,
  accent,
  page,
  photoUris,
  onOpenPhoto,
  onBookNow,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do, its parts split by "·". */
  kicker: string;
  location: string;
  accent: string;
  /** The page colour the top sits on. */
  page: string;
  /** Up to four top photos; they take turns, and swipe. */
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Book: jumps to the menu. Left out for a link-only provider. */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const colours = tonalColours(accent, page);
  const headline = tonalHeadline(kicker, location);
  const [photoIndex, setPhotoIndex] = useState(0);
  return (
    <View style={styles.wrap}>
      <TonalCard colour={colours.card} style={styles.wordCard}>
        <View style={styles.wordRow}>
          <NameText
            accessibilityRole="header"
            accessibilityLabel={name}
            style={withScriptRoom([styles.word, { color: colours.ink }, pickedFace(styles.word, pickedFont)])}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.45}
          >
            {letterName(name, "lower", nameCase)}
          </NameText>
          {tick ? <View style={styles.tick}>{tick}</View> : null}
        </View>
      </TonalCard>
      <TonalDots count={photoUris.length} index={Math.min(photoIndex, Math.max(0, photoUris.length - 1))} colours={colours} />
      <TonalCard colour={colours.card} style={[styles.heroCard, photoUris.length < 2 && styles.heroCardAlone]}>
        {photoUris.length > 0 ? (
          <TonalTopPhotos uris={photoUris} name={name} onIndex={setPhotoIndex} onOpen={onOpenPhoto} />
        ) : null}
        <View style={styles.heroFoot}>
          {headline ? <Text style={[styles.headline, { color: colours.ink }]}>{headline}</Text> : null}
          {onBookNow ? (
            <View style={styles.heroBook}>
              <TonalPill label={tr("discover.page.tonalBookNow")} a11y={tr("discover.page.bookNowGoToServices")} ink={colours.ink} onPress={onBookNow} />
            </View>
          ) : null}
        </View>
      </TonalCard>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** Tonal's titles, in lowercase like rhode's. A Custom section keeps its own name. */
export const TONAL_TITLES: Record<PageSectionKey, string> = {
  about: "about",
  policies: "before you book",
  services: "the menu",
  reviews: "reviews",
  hours: "hours",
  contact: "get in touch",
  info: "good to know",
  portfolio: "the looks",
  specialities: "specialities",
  policyPages: "the full policy",
  keyInfo: "key information",
  faq: "questions",
  aftercare: "aftercare",
  custom: "more",
  disclaimer: "the small print",
};

/** A section's title as Tonal sets it: bold lowercase, centred. */
export function TonalTitle({ section, custom, title, ink }: { section: PageSectionKey; custom: string | null; title: string; ink: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={[styles.title, { color: ink }]} numberOfLines={2}>{lower(custom ?? TONAL_TITLES[section] ?? title)}</Text>
    </View>
  );
}

/** The menu's big word: the category in lowercase, as rhode's "prep". */
export function tonalCategoryWord(category: string): string {
  return lower(category.trim());
}

export interface TonalLook {
  id: string;
  uri: string;
  caption: string;
}

const LOOK_SIZE = 268;
const LOOK_GAP = 12;
/** How much of the track the thumb covers. */
const THUMB_SHARE = 0.34;

/** Their work on a card: "looks by {name}", rounded squares that swipe, a track and two round arrows, and their Instagram. */
export function TonalLooks({
  name,
  looks,
  colours,
  onOpen,
  onInstagram,
  onSeeAll,
}: {
  name: string;
  looks: readonly TonalLook[];
  colours: TonalColours;
  onOpen?: ((index: number) => void) | undefined;
  /** Opens their Instagram; left out when they haven't added it. */
  onInstagram?: (() => void) | undefined;
  /** Opens every photo on one page; left out when the card shows them all. */
  onSeeAll?: (() => void) | undefined;
}) {
  const list = useRef<FlatList<TonalLook>>(null);
  const x = useRef(new Animated.Value(0)).current;
  const [index, setIndex] = useState(0);
  const [listWidth, setListWidth] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const step = LOOK_SIZE + LOOK_GAP;
  // How far the row can scroll: the photos and their gaps, less what shows.
  const scrollable = Math.max(1, looks.length * step - LOOK_GAP + 36 - listWidth);
  const thumb = trackWidth * THUMB_SHARE;
  const thumbX = x.interpolate({ inputRange: [0, scrollable], outputRange: [0, Math.max(0, trackWidth - thumb)], extrapolate: "clamp" });
  const go = (to: number) => {
    const next = Math.max(0, Math.min(looks.length - 1, to));
    setIndex(next);
    list.current?.scrollToOffset({ offset: next * step, animated: true });
  };
  const title = tr("discover.page.tonalLooksBy", { name: lower(tonalFirstName(name)) });
  return (
    <TonalCard colour={colours.card} style={styles.looksCard}>
      <View style={styles.looksHead}>
        <Text accessibilityRole="header" style={[styles.looksTitle, { color: colours.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{title}</Text>
        {onSeeAll ? (
          <TouchableOpacity onPress={onSeeAll} activeOpacity={0.75} hitSlop={10} accessibilityRole="button">
            <Text style={[styles.pillText, { color: colours.ink }]}>{`${tr("common.seeAll")} ${looks.length}`}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Animated.FlatList
        ref={list}
        data={looks}
        horizontal
        keyExtractor={look => look.id}
        showsHorizontalScrollIndicator={false}
        style={styles.looksRow}
        contentContainerStyle={styles.looksContent}
        snapToInterval={step}
        decelerationRate="fast"
        nestedScrollEnabled
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        onLayout={(e: LayoutChangeEvent) => setListWidth(Math.round(e.nativeEvent.layout.width))}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => setIndex(restingIndex(e, step, looks.length))}
        renderItem={({ item, index: at }) => (
          <TouchableOpacity
            activeOpacity={0.9}
            disabled={!onOpen}
            onPress={onOpen ? () => onOpen(at) : undefined}
            accessibilityRole="imagebutton"
            accessibilityLabel={item.caption || `Portfolio photo ${at + 1} of ${looks.length}`}
            style={[styles.look, { backgroundColor: colours.faint }]}
          >
            <Image source={{ uri: item.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
          </TouchableOpacity>
        )}
      />
      {looks.length > 1 ? (
        <View style={styles.track}>
          <View style={[styles.trackLine, { backgroundColor: colours.rule }]} onLayout={e => setTrackWidth(Math.round(e.nativeEvent.layout.width))}>
            <Animated.View style={[styles.trackThumb, { width: thumb, backgroundColor: colours.ink, transform: [{ translateX: thumbX }] }]} />
          </View>
          <TouchableOpacity onPress={() => go(index - 1)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr("common.back")} style={[styles.arrow, { borderColor: colours.ink }]} hitSlop={6}>
            <Ionicons name="chevron-back" size={15} color={colours.ink} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => go(index + 1)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr("common.next")} style={[styles.arrow, { borderColor: colours.ink }]} hitSlop={6}>
            <Ionicons name="chevron-forward" size={15} color={colours.ink} />
          </TouchableOpacity>
        </View>
      ) : null}
      {onInstagram ? (
        <View style={styles.looksFoot}>
          <TonalPill label={tr("discover.page.tonalMoreOnInstagram")} ink={colours.ink} onPress={onInstagram} />
        </View>
      ) : null}
    </TonalCard>
  );
}

const PORTRAIT_HEIGHT = 300;

/** Their About on a card: their portrait, the first sentence big, the rest under it, and Message. */
/** Tonal's About lettering: the whole About, big, as rhode's statement
 *  (owner, 2026-12-14: "keep typography in tonal still", after its Read more
 *  had set only the first line big). */
export const TONAL_ABOUT_TYPE = { fontSize: 24, lineHeight: 31 } as const;

export function TonalAbout({
  uri,
  name,
  lead,
  colours,
  onMessage,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  /** Words set big over the About; the page passes none and sets the whole
   *  About big as the children, so it can fold behind Read more. */
  lead: string;
  colours: TonalColours;
  onMessage?: (() => void) | undefined;
  /** The rest of their About, which opens and closes. */
  children?: React.ReactNode;
}) {
  const first = tonalFirstName(name);
  return (
    <TonalCard colour={colours.card}>
      {uri ? (
        <View style={styles.portrait}>
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessibilityLabel={name} />
        </View>
      ) : null}
      <View style={styles.aboutFoot}>
        {lead ? <Text style={[styles.aboutLead, { color: colours.ink }]}>{lead}</Text> : null}
        {children}
        {onMessage ? (
          <View style={styles.aboutMessage}>
            <TonalPill label={first ? tr("discover.page.tonalMessage", { name: first }) : tr("discover.page.messageLabel")} ink={colours.ink} onPress={onMessage} />
          </View>
        ) : null}
      </View>
    </TonalCard>
  );
}

/** Bricolage ExtraBold's lowercase runs about 0.58 of its size a letter at
 *  Tonal's tight spacing (a space about 0.25). */
const GIANT_ADVANCE = 0.58;
const GIANT_MAX = 120;

/** Below this a one-line name stops reading as the page's sign-off. */
const GIANT_ONE_LINE_MIN = 40;

function fitSize(line: string, width: number): number {
  const letters = Math.max(1, line.replace(/\s/g, "").length);
  const spaces = (line.match(/\s/g) ?? []).length;
  return Math.min(GIANT_MAX, Math.floor(width / (letters * GIANT_ADVANCE + spaces * 0.25)));
}

/**
 * The foot's name, whole, at the size that fits the width (at most 120). A
 * name too long to stay big on one line breaks at the space nearest its
 * middle and runs on two. Each line is 1.22 of the size: Bricolage's
 * lowercase reaches 1.18 above the baseline, and iOS cuts the tops off a
 * shorter line.
 */
export function tonalGiantType(name: string, width: number): { text: string; lines: 1 | 2; fontSize: number; lineHeight: number; letterSpacing: number } {
  const whole = name.trim();
  const oneLine = fitSize(whole, width);
  let text = whole;
  let lines: 1 | 2 = 1;
  let fontSize = oneLine;
  if (oneLine < GIANT_ONE_LINE_MIN) {
    const middle = whole.length / 2;
    let split = -1;
    for (let i = 0; i < whole.length; i += 1) {
      if (whole[i] === " " && (split < 0 || Math.abs(i - middle) < Math.abs(split - middle))) split = i;
    }
    if (split > 0) {
      const first = whole.slice(0, split);
      const second = whole.slice(split + 1);
      const twoLines = Math.min(fitSize(first, width), fitSize(second, width));
      if (twoLines > oneLine) {
        text = `${first}\n${second}`;
        lines = 2;
        fontSize = twoLines;
      }
    }
  }
  return { text, lines, fontSize, lineHeight: Math.ceil(fontSize * 1.22), letterSpacing: -fontSize * 0.04 };
}

export interface TonalFootLink {
  key: string;
  label: string;
  a11y: string;
  onPress: () => void;
}

/** The page's foot on a card: the hours, the ways in and the area in columns, a Message box, the name very big. */
export function TonalFoot({
  name,
  location,
  links,
  hours,
  colours,
  onMessage,
  hoursTitle,
  contactTitle,
}: {
  name: string;
  location: string;
  links: readonly TonalFootLink[];
  hours: readonly OpeningHoursRun[];
  colours: TonalColours;
  onMessage: () => void;
  /** The provider's own names for Opening Hours and Contact (Branding → Layout). */
  hoursTitle?: string | null | undefined;
  contactTitle?: string | null | undefined;
}) {
  const nameCase = useHeroNameCase();
  const place = location.trim();
  const first = tonalFirstName(name);
  // The whole name, as big as fits the card's width (owner, 2026-12-11: it
  // was cut off at the foot).
  const giantName = letterName(name.trim(), "lower", nameCase);
  const [giantWidth, setGiantWidth] = useState(0);
  const onGiantLayout = useCallback((e: LayoutChangeEvent) => setGiantWidth(Math.round(e.nativeEvent.layout.width)), []);
  const giantType = giantWidth > 0 ? tonalGiantType(giantName, giantWidth) : null;
  return (
    <TonalCard colour={colours.card} style={styles.foot}>
      <View style={styles.footCols}>
        {hours.length > 0 ? (
          <View style={styles.footCol}>
            <Text style={[styles.footHead, { color: colours.ink }]}>{(hoursTitle ?? tr("discover.page.tonalHours")).toUpperCase()}</Text>
            {hours.map(run => (
              <Text key={run.label} style={[styles.footLine, { color: colours.ink }]}>
                {`${run.label} ${run.isOpen ? run.hours : tr("discover.profile.closed")}`}
              </Text>
            ))}
          </View>
        ) : null}
        {links.length > 0 ? (
          <View style={styles.footCol}>
            <Text style={[styles.footHead, { color: colours.ink }]}>{(contactTitle ?? tr("discover.page.tonalContact")).toUpperCase()}</Text>
            {links.map(link => (
              <TouchableOpacity key={link.key} onPress={link.onPress} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={link.a11y} hitSlop={4}>
                <Text style={[styles.footLine, { color: colours.ink }]}>{link.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
        {place ? (
          <View style={styles.footCol}>
            <Text style={[styles.footHead, { color: colours.ink }]}>{tr("discover.page.maisonBasedIn").toUpperCase()}</Text>
            <Text style={[styles.footLine, { color: colours.ink }]}>{place}</Text>
          </View>
        ) : null}
      </View>
      <TouchableOpacity
        onPress={onMessage}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={tr("discover.page.messageLabel")}
        style={[styles.box, { backgroundColor: colours.chip }]}
      >
        <Text style={[styles.boxAsk, { color: colours.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {first ? tr("discover.page.tonalAskAnything", { name: first }) : tr("discover.page.messageLabel")}
        </Text>
        <View style={[styles.boxGo, { borderLeftColor: colours.rule }]}>
          <Text style={[styles.boxGoText, { color: colours.ink }]}>{tr("discover.page.messageLabel").toUpperCase()}</Text>
        </View>
      </TouchableOpacity>
      <View style={styles.giantWrap} onLayout={onGiantLayout} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {giantType ? (
          <Text
            style={[styles.giant, { fontSize: giantType.fontSize, lineHeight: giantType.lineHeight, letterSpacing: giantType.letterSpacing, color: colours.ink }]}
            numberOfLines={giantType.lines}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
          >
            {giantType.text}
          </Text>
        ) : null}
      </View>
    </TonalCard>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  card: { borderRadius: TONAL_RADIUS, overflow: "hidden" },
  wordCard: { marginHorizontal: 20, paddingVertical: 15, paddingHorizontal: 18 },
  wordRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  // Bricolage's lowercase reaches 1.18 of its size above the baseline: a
  // line under that cuts the tops of its ascenders on iOS.
  word: { flexShrink: 1, fontFamily: TONAL_WORD, fontSize: 31, lineHeight: 38, letterSpacing: -1.4, textAlign: "center" },
  tick: { marginTop: 2 },
  dots: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 9, paddingTop: 12, paddingBottom: 14 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  dotOn: { width: 10, height: 10, borderRadius: 5 },
  heroCard: { marginHorizontal: 20 },
  heroCardAlone: { marginTop: 20 },
  heroPhotos: { height: PHOTO_HEIGHT },
  heroFoot: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 22 },
  headline: { fontFamily: TONAL_TITLE, fontSize: 23, lineHeight: 29, letterSpacing: -0.2 },
  heroBook: { marginTop: 16, alignItems: "flex-start" },
  details: { paddingHorizontal: 18, paddingTop: 16, alignItems: "center" },
  pill: { borderWidth: 1.5, borderRadius: 40, paddingVertical: 7, paddingHorizontal: 26, alignItems: "center", justifyContent: "center", minHeight: 36 },
  pillWide: { alignSelf: "stretch", paddingHorizontal: 10 },
  pillText: { fontFamily: TONAL_LABEL, fontSize: 14, lineHeight: 18, letterSpacing: 0.3 },
  titleWrap: { alignSelf: "stretch", alignItems: "center", paddingTop: 14, paddingBottom: 16 },
  title: { fontFamily: TONAL_TITLE, fontSize: 23, lineHeight: 29, letterSpacing: -0.2, textAlign: "center" },
  looksCard: { paddingTop: 18, paddingBottom: 22 },
  looksHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, paddingHorizontal: 18, marginBottom: 14 },
  looksTitle: { flexShrink: 1, fontFamily: TONAL_TITLE, fontSize: 20, lineHeight: 26 },
  looksRow: { flexGrow: 0 },
  looksContent: { paddingHorizontal: 18, gap: LOOK_GAP },
  look: { width: LOOK_SIZE, height: LOOK_SIZE, borderRadius: 9, overflow: "hidden" },
  track: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18, paddingHorizontal: 18 },
  trackLine: { flex: 1, height: 1 },
  trackThumb: { position: "absolute", left: 0, top: -0.5, height: 2 },
  arrow: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.3, alignItems: "center", justifyContent: "center" },
  looksFoot: { alignItems: "center", marginTop: 22 },
  portrait: { height: PORTRAIT_HEIGHT },
  aboutFoot: { paddingHorizontal: 18, paddingTop: 20, paddingBottom: 22 },
  aboutLead: { ...TONAL_ABOUT_TYPE, marginBottom: 14 },
  aboutMessage: { marginTop: 16, alignItems: "flex-start" },
  foot: { paddingTop: 24 },
  footCols: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 18, rowGap: 20, columnGap: 14 },
  footCol: { flexBasis: "44%", flexGrow: 1 },
  footHead: { fontFamily: TONAL_LABEL, fontSize: 13.5, lineHeight: 18, letterSpacing: 0.4, marginBottom: 10 },
  footLine: { fontSize: 14, lineHeight: 20, marginBottom: 7 },
  box: { flexDirection: "row", alignItems: "stretch", marginTop: 20, marginHorizontal: 18, borderRadius: TONAL_RADIUS, overflow: "hidden", minHeight: 48 },
  boxAsk: { flex: 1, alignSelf: "center", paddingHorizontal: 16, fontSize: 14.5, lineHeight: 20 },
  boxGo: { borderLeftWidth: 1, paddingHorizontal: 18, justifyContent: "center" },
  boxGoText: { fontFamily: TONAL_LABEL, fontSize: 14, lineHeight: 18, letterSpacing: 0.4 },
  // The name runs off the card's foot: only its top two thirds show.
  giantWrap: { marginTop: 18, marginHorizontal: 18, marginBottom: 14 },
  giant: { fontFamily: TONAL_WORD, textAlign: "center", opacity: 0.92 },
});
