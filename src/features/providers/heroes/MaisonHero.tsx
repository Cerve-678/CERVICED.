// src/features/providers/heroes/MaisonHero.tsx
//
// The Maison page style, after the kabelluxehair.co shop pages the owner sent
// on 2026-12-11 (mockup .claude/handoffs/maison/Maison.html, picked whole:
// "yes build"). A plain page (barePage) in the provider's own page colour.
//
// The top (hero 'maisonTop'): their photo the width of the page with what
// they do in small spaced letters, the name in capitals, their area, and a
// white square Book now (the thin wordmark that sat over it was taken out,
// owner 2026-12-11: the name only once); under it a band of their colour that slowly runs
// their service names and area, and stands still under Reduce Motion.
// Titles (heading 'maisonSerif') are a Cormorant title on the left ("The
// looks", "The menu", "Before you book"). Their work (photoLayout
// 'maisonLooks') is a row of tall photos with the next one peeking; a photo
// tagged with a service carries its name and Book this look. Pale boxes two
// across hold the facts they've set (area, open days, deposit, patch test).
// The menu (serviceLayout 'maisonMenu') opens on a card per category, then
// Cormorant rows over fine rules with a square outlined BOOK (button
// 'maisonBox'). Policies (policies 'maisonRows') are ruled rows that open.
// The page ends on a dark foot: the wordmark, their area, the ways in and
// their hours (the flag `maisonPage`).
// A Business Name Font picked in Branding → Name (anything but Classic)
// letters the name and every section's titles and names (owner, 2026-12-11:
// "allow for font change in maison, its apply to all sections"); the small
// spaced labels and the body lines keep Maison's own type so they stay
// readable in a script (`maisonFace`, PageStyle.titleFontKey).

import React, { useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { HeroPhoto } from "../HeroPhoto";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { resolveProviderFontFamily, resolveProviderFontScale, resolveProviderNameLineHeight } from "../../../constants/providerFonts";
import type { WeeklyOpeningHoursDay } from "../../../services/AvailabilityService";
import type { OpeningHoursRun } from "../page/groupOpeningHours";
import { tr, trp } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";
import { NameText } from "./NameText";

/** The faces: the shop's Didone wordmark, its Garamond titles, its spaced sans. */
export const MAISON_WORDMARK = "BodoniModa-Regular";
export const MAISON_SERIF = "CormorantGaramond-Light";
export const MAISON_SANS = "TenorSans_400Regular";
export const MAISON_BODY = "Jost-Light";

/** The Business Name Font laid over one of Maison's display faces at that
 *  face's own size, thin scripts drawn larger with the taller line their
 *  loops need. Undefined (no font picked) keeps Maison's own face. */
export function maisonFace(fontKey: string | null | undefined, size: number): TextStyle | undefined {
  if (!fontKey) return undefined;
  const fontSize = size * resolveProviderFontScale(fontKey);
  return { fontFamily: resolveProviderFontFamily(fontKey), fontWeight: "400", fontSize, lineHeight: resolveProviderNameLineHeight(fontKey, fontSize) };
}

const PHOTO_HEIGHT = 330;
/** The white of the top's Book now, and the ink on it. */
const PAPER = "#FFFFFF";
const PAPER_INK = "#1E1B19";

export interface MaisonColours {
  /** The band, the dark square buttons and Book this look. */
  button: string;
  buttonInk: string;
  /** The pale fact boxes, a step from the page. */
  box: string;
  /** The fine rules between rows. */
  rule: string;
  /** The page's foot. */
  foot: string;
  footInk: { text: string; sub: string };
}

function inkOn(colour: string): { text: string; sub: string } {
  return contrastRatio(colour, "#FFFFFF") >= contrastRatio(colour, PAPER_INK)
    ? { text: "#FFFFFF", sub: "#E7E0D7" }
    : { text: PAPER_INK, sub: "#4A423C" };
}

/**
 * Maison's colours from the provider's accent and page. The reference's
 * buttons are a deep warm ink on its stone page; here they're the provider's
 * colour exactly as picked, their words in the ink that reads on it (they
 * used to be moved until they stood out from the page, so a black accent on
 * a dark page came out grey: owner, 2026-12-23). The boxes are a
 * small step from the page; the foot is near black on a pale page and a step
 * darker than a dark one.
 */
export function maisonColours(accent: string, page: string): MaisonColours {
  const dark = isDarkColor(page);
  const button = /^#[0-9a-f]{6}$/i.test(accent) ? accent : accentOnSheet(accent, page, 3);
  const pageInk = dark ? "#EFEAE3" : PAPER_INK;
  const foot = dark ? blend(page, "#000000", 0.55) : blend(accent, PAPER_INK, 0.88);
  return {
    button,
    buttonInk: inkOn(button).text,
    box: blend(page, dark ? "#FFFFFF" : "#000000", dark ? 0.07 : 0.045),
    rule: withAlpha(pageInk, dark ? 0.22 : 0.18),
    foot,
    footInk: inkOn(foot),
  };
}

/** What they do in small spaced letters: "Lashes · Brows", from "LASHES · BROWS". */
export function maisonKicker(kicker: string): string {
  return kicker
    .split("·")
    .map(part => part.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 3)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" · ");
}

/** The band's words: each service name once, in menu order, then their area. */
export function maisonBandWords(serviceNames: readonly string[], location: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const raw of serviceNames) {
    const service = raw.trim();
    const key = service.toLowerCase();
    if (!service || seen.has(key)) continue;
    seen.add(key);
    words.push(service);
    if (words.length >= 8) break;
  }
  const place = location.trim();
  if (place) words.push(place);
  return words;
}

export function MaisonHero({
  name,
  kicker,
  location,
  accent,
  page,
  photoUri,
  onOpenPhoto,
  onBookNow,
  bandWords,
  tick,
  details,
  fontKey,
}: {
  name: string;
  /** What they do, its parts split by "·". */
  kicker: string;
  location: string;
  accent: string;
  /** The page colour the top sits on. */
  page: string;
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  /** Book now: jumps to the menu. Left out for a link-only provider. */
  onBookNow?: (() => void) | undefined;
  /** Their service names and area, for the running band. */
  bandWords: readonly string[];
  tick: React.ReactNode;
  details: React.ReactNode;
  /** The Business Name Font, when one is picked. */
  fontKey?: string | null | undefined;
}) {
  const nameCase = useHeroNameCase();
  const colours = maisonColours(accent, page);
  const caps = letterName(name, "upper", nameCase);
  const small = maisonKicker(kicker);
  const place = location.trim();
  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        activeOpacity={0.95}
        disabled={!photoUri || !onOpenPhoto}
        onPress={onOpenPhoto}
        accessibilityRole={photoUri ? "imagebutton" : undefined}
        accessibilityLabel={photoUri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={[styles.stage, { backgroundColor: blend(colours.button, "#000000", 0.35) }]}
      >
        {photoUri ? <HeroPhoto uri={photoUri} /> : null}
        <LinearGradient
          colors={["rgba(0,0,0,0.36)", "rgba(0,0,0,0.06)", "rgba(0,0,0,0.2)"]}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.over} pointerEvents="box-none">
          {small ? <Text style={styles.kick} numberOfLines={1}>{small}</Text> : null}
          <View style={styles.capsRow}>
            <NameText accessibilityRole="header" accessibilityLabel={name} style={withScriptRoom([styles.caps, maisonFace(fontKey, 23)])} numberOfLines={nameLines(name, 2)} adjustsFontSizeToFit minimumFontScale={0.5}>{caps}</NameText>
            {tick ? <View style={styles.tick}>{tick}</View> : null}
          </View>
          {place ? <Text style={styles.place} numberOfLines={2}>{place}</Text> : null}
          {onBookNow ? (
            <TouchableOpacity
              onPress={onBookNow}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={tr("discover.page.bookNowGoToServices")}
              style={styles.bookNow}
            >
              <Text style={styles.bookNowText}>{tr("discover.page.maisonBookNow").toUpperCase()}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </TouchableOpacity>
      {bandWords.length > 0 ? <MaisonBand words={bandWords} colours={colours} /> : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** The band of their colour that slowly runs their service names and area; still under Reduce Motion. */
export function MaisonBand({ words, colours }: { words: readonly string[]; colours: Pick<MaisonColours, "button" | "buttonInk"> }) {
  const still = useReducedMotion();
  const [runWidth, setRunWidth] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(x);
    x.value = 0;
    if (still || runWidth <= 0) return undefined;
    // About 30 points a second, like the reference's slow ticker.
    x.value = withRepeat(withTiming(-runWidth, { duration: Math.round(runWidth * 33), easing: Easing.linear }), -1, false);
    return () => cancelAnimation(x);
  }, [still, runWidth, x]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const onRunLayout = (e: LayoutChangeEvent) => setRunWidth(Math.round(e.nativeEvent.layout.width));
  const run = (copy: number) => (
    <View key={copy} style={styles.bandRun} onLayout={copy === 0 ? onRunLayout : undefined}>
      {words.map(word => (
        <React.Fragment key={`${copy}-${word}`}>
          <Text style={[styles.bandWord, { color: colours.buttonInk }]}>{word.toUpperCase()}</Text>
          <Text style={[styles.bandDot, { color: colours.buttonInk }]}>•</Text>
        </React.Fragment>
      ))}
    </View>
  );
  return (
    <View style={[styles.band, { backgroundColor: colours.button }]} accessible accessibilityLabel={words.join(", ")}>
      <Animated.View style={[styles.bandTrack, moving]}>
        {[0, 1, 2].map(run)}
      </Animated.View>
    </View>
  );
}

/** Maison's titles, in sentence case. The four the owner saw are its own words. */
export const MAISON_TITLES: Record<PageSectionKey, string> = {
  about: "Meet your artist",
  policies: "Before you book",
  services: "The menu",
  reviews: "Reviews",
  hours: "Opening hours",
  contact: "Get in touch",
  info: "Good to know",
  portfolio: "The looks",
  specialities: "Specialities",
  policyPages: "The full policy",
  keyInfo: "Key information",
  faq: "Questions",
  aftercare: "Aftercare",
  custom: "More information",
  disclaimer: "The small print",
};

/** A section's title as Maison sets it: a light Garamond title on the left. A Custom section keeps its own name. */
export function MaisonTitle({ section, custom, title, ink, fontKey }: { section: PageSectionKey; custom: string | null; title: string; ink: string; fontKey?: string | null | undefined }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={withScriptRoom([styles.title, maisonFace(fontKey, 30), { color: ink }])} numberOfLines={2}>{custom ?? MAISON_TITLES[section] ?? title}</Text>
    </View>
  );
}

export interface MaisonFact {
  key: "area" | "open" | "deposit" | "patch";
  title: string;
  line: string;
}

/** "Tuesday to Saturday" when the open days run on, or the days listed. */
export function maisonOpenDays(days: readonly WeeklyOpeningHoursDay[]): string {
  // Monday first, as a week reads in the UK.
  const week = [...days].sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));
  const open = week.filter(day => day.isOpen);
  if (open.length === 0) return "";
  if (open.length === 7) return tr("discover.page.maisonEveryDay");
  if (open.length === 1) return open[0]!.label;
  const firstAt = week.indexOf(open[0]!);
  const runsOn = open.every((day, index) => week[firstAt + index] === day);
  if (runsOn) return tr("discover.page.maisonDaysRun", { first: open[0]!.label, last: open[open.length - 1]!.label });
  return open.map(day => day.label.slice(0, 3)).join(", ");
}

/**
 * The pale boxes' facts, each only when the provider has set it: where they
 * are, the days they open, a deposit taken at booking, and a patch test when
 * any of their treatments asks for one. A link-only provider's policies
 * aren't applied here, so their deposit isn't claimed.
 */
export function maisonFacts({
  location,
  openingHours,
  deposit,
  patchTests,
}: {
  location: string;
  openingHours: readonly WeeklyOpeningHoursDay[] | null;
  /** "£20" or "20%" when a deposit is required at booking; null otherwise. */
  deposit: string | null;
  /** How many of their services ask for a patch test, out of how many. */
  patchTests: { needed: number; of: number };
}): MaisonFact[] {
  const facts: MaisonFact[] = [];
  const place = location.trim();
  if (place) facts.push({ key: "area", title: tr("discover.page.maisonBasedIn"), line: place });
  const days = openingHours ? maisonOpenDays(openingHours) : "";
  if (days) facts.push({ key: "open", title: tr("discover.page.maisonOpen"), line: days });
  if (deposit) facts.push({ key: "deposit", title: tr("discover.page.maisonDeposit", { amount: deposit }), line: tr("discover.page.maisonDepositTaken") });
  if (patchTests.needed > 0) {
    facts.push({
      key: "patch",
      title: tr("discover.page.maisonPatchTest"),
      line: patchTests.needed >= patchTests.of ? tr("discover.page.maisonPatchAll") : tr("discover.page.maisonPatchSome"),
    });
  }
  return facts;
}

/** The pale boxes, two across. One fact on its own takes the row. */
export function MaisonFacts({ facts, box, ink, sub, fontKey }: { facts: readonly MaisonFact[]; box: string; ink: string; sub: string; fontKey?: string | null | undefined }) {
  if (facts.length === 0) return null;
  return (
    <View style={styles.facts}>
      {facts.map(fact => (
        <View key={fact.key} style={[styles.fact, facts.length === 1 && styles.factWide, { backgroundColor: box }]}>
          <Text style={withScriptRoom([styles.factTitle, maisonFace(fontKey, 22), { color: ink }])} numberOfLines={2}>{fact.title}</Text>
          <Text style={[styles.factLine, { color: sub }]} numberOfLines={2}>{fact.line}</Text>
        </View>
      ))}
    </View>
  );
}

export interface MaisonLook {
  id: string;
  uri: string;
  /** The tagged service's name, or the photo's own caption. */
  title: string;
  /** Books the tagged service; left out when the photo has none. */
  onBook?: (() => void) | undefined;
}

const LOOK_WIDTH = 268;
const LOOK_HEIGHT = 330;
const LOOK_GAP = 14;

/** Their work as tall photos in a row, the next one peeking; a tagged photo books its service. */
export function MaisonLooks({
  looks,
  colours,
  ink,
  onOpen,
  fontKey,
}: {
  looks: readonly MaisonLook[];
  colours: Pick<MaisonColours, "button" | "buttonInk">;
  ink: string;
  onOpen?: ((index: number) => void) | undefined;
  fontKey?: string | null | undefined;
}) {
  return (
    // A list, not a ScrollView: the whole portfolio is in this row, so only
    // the photos near the screen are drawn.
    <FlatList
      data={looks}
      horizontal
      keyExtractor={look => look.id}
      showsHorizontalScrollIndicator={false}
      style={styles.looks}
      contentContainerStyle={styles.looksContent}
      snapToInterval={LOOK_WIDTH + LOOK_GAP}
      decelerationRate="fast"
      nestedScrollEnabled
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      renderItem={({ item, index }) => (
        <View style={styles.look}>
          <TouchableOpacity
            activeOpacity={0.9}
            disabled={!onOpen}
            onPress={onOpen ? () => onOpen(index) : undefined}
            accessibilityRole="imagebutton"
            accessibilityLabel={item.title || `Portfolio photo ${index + 1} of ${looks.length}`}
            style={[styles.lookPhoto, { backgroundColor: withAlpha(ink, 0.08) }]}
          >
            <Image source={{ uri: item.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
          </TouchableOpacity>
          {item.title ? <Text style={withScriptRoom([styles.lookTitle, maisonFace(fontKey, 25), { color: ink }])} numberOfLines={2}>{item.title}</Text> : null}
          {item.onBook ? (
            <TouchableOpacity
              onPress={item.onBook}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`${tr("discover.page.maisonBookThisLook")}: ${item.title}`}
              style={[styles.lookBook, { backgroundColor: colours.button }]}
            >
              <Text style={[styles.lookBookText, { color: colours.buttonInk }]}>{tr("discover.page.maisonBookThisLook").toUpperCase()}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    />
  );
}

export interface MaisonCategory {
  name: string;
  count: number;
  /** The first photo among its services, as the menu stores it; null when none has one. */
  image: unknown;
}

const CATEGORY_WIDTH = 236;
/** A picked font draws the category names a step smaller than Maison's 28:
 *  a script in capitals runs much wider, and a long name broke mid-word. */
const CARD_NAME_PICKED_SIZE = 22;
/** The foot's name in a picked font, a step under the wordmark's 26 for the same reason. */
const FOOT_NAME_PICKED_SIZE = 22;

/** A category's name in capitals, as the shop sets its collections. */
function categoryCaps(category: string): string {
  return category.toUpperCase();
}

/** The menu opens on a card per category, the chosen one's button filled. */
export function MaisonCategoryCards({
  categories,
  selected,
  onSelect,
  kicker,
  colours,
  fontKey,
}: {
  categories: readonly MaisonCategory[];
  selected: string;
  onSelect: (name: string) => void;
  /** Their name, small and spaced over each category. */
  kicker: string;
  colours: Pick<MaisonColours, "button" | "buttonInk">;
  fontKey?: string | null | undefined;
}) {
  return (
    <FlatList
      data={categories}
      horizontal
      keyExtractor={category => `maison-${category.name}`}
      showsHorizontalScrollIndicator={false}
      style={styles.cards}
      contentContainerStyle={styles.cardsContent}
      nestedScrollEnabled
      renderItem={({ item }) => {
        const on = item.name === selected;
        return (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => onSelect(item.name)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${item.name}, ${trp("discover.page.maisonServices", item.count)}`}
            style={[styles.card, { backgroundColor: blend(colours.button, "#000000", 0.3) }]}
          >
            {item.image ? (
              <Image source={item.image as NonNullable<React.ComponentProps<typeof Image>["source"]>} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
            ) : null}
            <LinearGradient
              colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.48)"]}
              start={{ x: 0, y: 0.35 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.cardFoot}>
              {kicker ? <Text style={styles.cardKicker} numberOfLines={1}>{kicker}</Text> : null}
              <Text style={withScriptRoom([styles.cardName, maisonFace(fontKey, CARD_NAME_PICKED_SIZE)])} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{categoryCaps(item.name)}</Text>
              <View style={[styles.cardButton, on ? { backgroundColor: colours.button } : styles.cardButtonOpen]}>
                <Text style={[styles.cardButtonText, { color: on ? colours.buttonInk : "#FFFFFF" }]}>
                  {trp("discover.page.maisonServices", item.count).toUpperCase()}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        );
      }}
    />
  );
}

export interface MaisonFootLink {
  key: string;
  label: string;
  a11y: string;
  onPress: () => void;
}

/** The page's foot: the wordmark, their area, the ways in as outlined boxes, their hours. */
export function MaisonFoot({
  name,
  location,
  links,
  hours,
  colours,
  fontKey,
}: {
  name: string;
  location: string;
  links: readonly MaisonFootLink[];
  hours: readonly OpeningHoursRun[];
  colours: Pick<MaisonColours, "foot" | "footInk">;
  fontKey?: string | null | undefined;
}) {
  const nameCase = useHeroNameCase();
  const place = location.trim();
  return (
    <View style={[styles.foot, { backgroundColor: colours.foot }]}>
      <Text style={withScriptRoom([styles.footWord, maisonFace(fontKey, FOOT_NAME_PICKED_SIZE), { color: colours.footInk.text }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {letterName(name, "upper", nameCase)}
      </Text>
      {place ? <Text style={[styles.footPlace, { color: colours.footInk.sub }]}>{place.toUpperCase()}</Text> : null}
      {links.length > 0 ? (
        <View style={styles.footLinks}>
          {links.map(link => (
            <TouchableOpacity
              key={link.key}
              onPress={link.onPress}
              activeOpacity={0.75}
              accessibilityRole="link"
              accessibilityLabel={link.a11y}
              style={[styles.footLink, { borderColor: withAlpha(colours.footInk.text, 0.55) }]}
            >
              <Text style={[styles.footLinkText, { color: colours.footInk.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {link.label.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      {hours.length > 0 ? (
        <View style={styles.footHours}>
          {hours.map(run => (
            <Text key={run.label} style={[styles.footHoursText, { color: colours.footInk.sub }]}>
              {`${run.label}  ${run.isOpen ? run.hours : tr("discover.profile.closed")}`}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  tick: { marginTop: 12 },
  stage: { height: PHOTO_HEIGHT, overflow: "hidden" },
  over: { position: "absolute", left: 18, right: 18, top: 26, alignItems: "center" },
  kick: { fontFamily: MAISON_SANS, fontSize: 12.5, lineHeight: 17, letterSpacing: 3.4, color: "#FFFFFF", textAlign: "center" },
  capsRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  caps: { marginTop: 12, flexShrink: 1, fontFamily: MAISON_SANS, fontSize: 23, lineHeight: 28, letterSpacing: 0.4, color: "#FFFFFF", textAlign: "center" },
  place: { marginTop: 4, fontFamily: MAISON_BODY, fontSize: 15.5, lineHeight: 21, color: "#FFFFFF", textAlign: "center" },
  bookNow: { alignSelf: "stretch", marginTop: 22, backgroundColor: PAPER, paddingVertical: 15, alignItems: "center" },
  bookNowText: { fontFamily: MAISON_SANS, fontSize: 15, lineHeight: 19, letterSpacing: 1, color: PAPER_INK },
  band: { overflow: "hidden", paddingVertical: 11 },
  bandTrack: { flexDirection: "row", alignSelf: "flex-start" },
  bandRun: { flexDirection: "row", alignItems: "center" },
  bandWord: { fontFamily: MAISON_SANS, fontSize: 12.5, lineHeight: 17, letterSpacing: 0.8, paddingHorizontal: 11 },
  bandDot: { fontFamily: MAISON_SANS, fontSize: 12.5, lineHeight: 17, paddingHorizontal: 11 },
  details: { paddingHorizontal: 18, paddingTop: 16, alignItems: "center" },
  titleWrap: { alignSelf: "stretch", paddingTop: 10, paddingBottom: 12 },
  title: { fontFamily: MAISON_SERIF, fontSize: 30, lineHeight: 36 },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fact: { width: "48.5%", flexGrow: 1, paddingVertical: 20, paddingHorizontal: 8, alignItems: "center" },
  factWide: { width: "100%" },
  factTitle: { fontFamily: MAISON_SERIF, fontSize: 22, lineHeight: 26, textAlign: "center" },
  factLine: { marginTop: 4, fontFamily: MAISON_BODY, fontSize: 13, lineHeight: 17, textAlign: "center" },
  looks: { marginHorizontal: -20 },
  looksContent: { paddingHorizontal: 20, gap: LOOK_GAP },
  look: { width: LOOK_WIDTH },
  lookPhoto: { width: LOOK_WIDTH, height: LOOK_HEIGHT, borderRadius: 4, overflow: "hidden" },
  lookTitle: { marginTop: 14, fontFamily: MAISON_SERIF, fontSize: 25, lineHeight: 29 },
  lookBook: { alignSelf: "flex-start", marginTop: 12, paddingVertical: 13, paddingHorizontal: 22 },
  lookBookText: { fontFamily: MAISON_SANS, fontSize: 13, lineHeight: 17, letterSpacing: 1.6 },
  cards: { marginHorizontal: -20, marginBottom: 18 },
  cardsContent: { paddingHorizontal: 20, gap: 12 },
  card: { width: CATEGORY_WIDTH, height: 300, overflow: "hidden", justifyContent: "flex-end" },
  cardFoot: { alignItems: "center", paddingHorizontal: 14, paddingBottom: 20 },
  cardKicker: { fontFamily: MAISON_SANS, fontSize: 11, lineHeight: 15, letterSpacing: 3.3, color: "#FFFFFF" },
  cardName: { marginTop: 6, marginBottom: 14, fontFamily: MAISON_SANS, fontSize: 28, lineHeight: 32, color: "#FFFFFF", textAlign: "center" },
  cardButton: { paddingVertical: 11, paddingHorizontal: 22 },
  cardButtonOpen: { borderWidth: 1, borderColor: "rgba(255,255,255,0.85)" },
  cardButtonText: { fontFamily: MAISON_SANS, fontSize: 12, lineHeight: 16, letterSpacing: 1.8 },
  foot: { marginHorizontal: -20, marginTop: 20, paddingHorizontal: 20, paddingTop: 34, paddingBottom: 40, alignItems: "center" },
  footWord: { fontFamily: MAISON_WORDMARK, fontSize: 26, lineHeight: 33, letterSpacing: 1.5, textAlign: "center" },
  footPlace: { marginTop: 8, fontFamily: MAISON_SANS, fontSize: 11, lineHeight: 15, letterSpacing: 3, textAlign: "center" },
  footLinks: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 22, alignSelf: "stretch" },
  footLink: { flexGrow: 1, flexBasis: "40%", borderWidth: 1, paddingVertical: 12, paddingHorizontal: 8, alignItems: "center" },
  footLinkText: { fontFamily: MAISON_SANS, fontSize: 12, lineHeight: 16, letterSpacing: 1.8 },
  footHours: { marginTop: 20, alignItems: "center", gap: 2 },
  footHoursText: { fontFamily: MAISON_BODY, fontSize: 13.5, lineHeight: 21, textAlign: "center" },
});
