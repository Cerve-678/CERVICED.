// src/features/providers/PageStylePicker.tsx
//
// Branding → Page Style: a rail of small drawings of the profile, one per
// style, in the provider's own colours. Each drawing shows what that style
// changes — the logo frame, the heading voice and the card surface — rather
// than a screenshot, so it stays right for every colour set.

import { velvetNameStops } from "./heroes/VelvetHero";
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { LayoutChangeEvent, ScrollViewInstance } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import Svg, { Path } from 'react-native-svg';
import { PAGE_STYLES, type PageStyle, type PageStyleKey } from '../../constants/pageStyles';
import { accentOnSheet, blend, isDarkColor, withAlpha } from '../../constants/providerThemes';
import { signpostColours } from './heroes/SignpostHero';
import { maisonColours } from './heroes/MaisonHero';
import { tonalColours } from './heroes/TonalHero';
import { glazeColours } from './heroes/GlazeHero';
import { plushColours } from './heroes/PlushHero';
import { afterDarkColours } from './heroes/AfterDarkHero';
import { ZebraStripes, zebraColours } from './heroes/ZebraHero';
import { afterglowColours } from './heroes/AfterglowHero';
import { PINSTRIPE_SQUEEZE, pinstripeColours } from './heroes/PinstripeHero';
import { ZINE_PAPER, zineColours } from './heroes/ZineHero';
import { PARLOUR_CAPS, parlourColours } from './heroes/ParlourHero';
import { LINEN_SERIF, linenColours } from './heroes/LinenHero';
import { SALON_SCRIPT, salonColours } from './heroes/SalonHero';
import { TEAHOUSE_HEAVY, TEAHOUSE_MEDIUM, teahouseColours } from './heroes/TeahouseHero';
import { BOARD_SANS_MEDIUM } from './heroes/BrandBoardHero';
import { brandBoardColours } from './heroes/brandBoardColours';
import { reelColours } from './heroes/ReelHero';
import { BILLBOARD_HEAVY, billboardColours } from './heroes/BillboardHero';
import { blushColours, blushFilled } from './heroes/BlushHero';
import { BowGlyph, ribbonColours, stripeColours } from './heroes/demureOrnaments';
import { neonColours, neonWallColour } from './heroes/NeonHero';
import { capsuleTones } from './heroes/CapsuleHero';
import { chromeGlow, glowShadow } from './heroes/ChromeHero';
import { OS_BUBBLES, OS_INK } from './heroes/DesktopHero';
import { callingCardInk } from './heroes/CallingCardHero';
import { ChromeDrop, ChromeText } from './heroes/ChromeText';
import { PARISIENNE_DESCENT, dollStops, SpikeStar } from './heroes/DollHero';
import { RAW_MONO, slantOverInk } from './ProfilePageStyle';
import { heroPress, pressedFace } from './heroes/EmbossedHero';
import { latteInk, latteShade } from './heroes/LatteHero';
import { VeilBackdrop } from './heroes/SheerHero';
import { HazeBackdrop } from './heroes/HazeHero';
import { PagePattern } from './pageParts';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';
import { glamLine } from './heroes/GlamHero';

import { withScriptRoom, withScriptRoomOnLine } from './heroes/scriptRoom';
interface Props {
  value: PageStyleKey;
  onChange: (key: PageStyleKey) => void;
  /** Link-only providers get Classic only; the rest show locked. */
  isLocked?: (key: PageStyleKey) => boolean;
  onLockedPress?: () => void;
  gradient: readonly string[];
  accent: string;
  sheet: string;
  /** The theme's card colour: Gazette's front page is printed on it. */
  cardColour: string;
  textColor: string;
  subColor: string;
  borderColor: string;
  /** Their background photo: on the profile it fills the page behind the
   *  inset sheet, so every thumbnail shows it there too. */
  backgroundImage?: string | null;
}

export default function PageStylePicker({
  value,
  onChange,
  isLocked,
  onLockedPress,
  gradient,
  accent,
  sheet,
  cardColour,
  textColor,
  subColor,
  borderColor,
  backgroundImage = null,
}: Props) {
  // The row opens at their own style, not at Classic with 78 to swipe past.
  // Once only: after that the row stays where they've scrolled it.
  const rowRef = React.useRef<ScrollViewInstance>(null);
  const opened = React.useRef(false);
  const openAtPicked = (e: LayoutChangeEvent) => {
    if (opened.current) return;
    opened.current = true;
    const index = PAGE_STYLES.findIndex(s => s.key === value);
    if (index <= 0) return;
    const viewport = e.nativeEvent.layout.width;
    const content = PAGE_STYLES.length * OPTION_WIDTH + (PAGE_STYLES.length - 1) * OPTION_GAP + RAIL_END;
    const centred = index * (OPTION_WIDTH + OPTION_GAP) - (viewport - OPTION_WIDTH) / 2;
    const x = Math.max(0, Math.min(centred, content - viewport));
    rowRef.current?.scrollTo({ x, animated: false });
  };
  return (
    <ScrollView
      ref={rowRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rail}
      onLayout={openAtPicked}
    >
      {PAGE_STYLES.map(style => {
        const selected = value === style.key;
        const locked = isLocked?.(style.key) ?? false;
        return (
          <TouchableOpacity
            key={style.key}
            style={[styles.option, locked && styles.locked]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              if (locked) onLockedPress?.();
              else onChange(style.key);
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${style.name}: ${style.description}${locked ? ', locked' : ''}`}
          >
            <View style={[styles.frame, { borderColor: selected ? textColor : borderColor }, selected && styles.frameOn]}>
              <MiniProfile style={style} gradient={gradient} accent={accent} sheet={sheet} cardColour={cardColour} backgroundImage={backgroundImage} />
              {locked ? (
                <View style={styles.lock}>
                  <Ionicons name="lock-closed" size={12} color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            <Text style={[styles.name, { color: selected ? textColor : subColor }]}>{style.name}</Text>
            <Text style={[styles.description, { color: subColor }]} numberOfLines={3}>{style.description}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const MINI_HEADING: Record<PageStyleKey, { lead?: string; text: string }> = {
  classic: { get text() { return tr('shared.newc.services'); } },
  cover: { text: 'services' },
  arch: { lead: 'The', get text() { return tr('shared.newc.services'); } },
  framed: { get text() { return tr('shared.newc.services'); } },
  scrapbook: { lead: 'THE', text: 'services' },
  spa: { text: 'SERVICES' },
  glossy: { text: 'services' },
  editorial: { lead: 'The', text: 'SERVICES' },
  heritage: { lead: 'The', text: 'SERVICES' },
  duet: { lead: 'The', text: 'SERVICES' },
  groovy: { text: 'the services' },
  gallery: { get text() { return tr('shared.newc.theServices'); } },
  apothecary: { text: 'THE SERVICES' },
  snapshot: { text: 'THE SERVICES' },
  signature: { lead: '03', get text() { return tr('shared.newc.theServices'); } },
  quiet: { text: 'THE SERVICES' },
  sheer: { text: 'THE SERVICES' },
  sheerFloating: { text: 'THE SERVICES' },
  sheerBoxed: { text: 'THE SERVICES' },
  embossed: { text: 'THE SERVICES' },
  callingCard: { text: 'THE SERVICES' },
  boutique: { get text() { return tr('shared.newc.theServices'); } },
  gazette: { text: 'THE SERVICES' },
  novel: { lead: 'CHAPTER III', get text() { return tr('shared.newc.theServices'); } },
  studio: { lead: 'the', text: 'SERVICES' },
  lounge: { text: 'THE SERVICES' },
  softFocus: { text: 'THE SERVICES' },
  hush: { text: 'SERVICES' },
  stripes: { text: 'SERVICES' },
  bow: { get text() { return tr('shared.newc.theServices'); } },
  pure: { get text() { return tr('shared.newc.services'); } },
  grid: { lead: '03', get text() { return tr('shared.newc.services'); } },
  slate: { text: 'SERVICES' },
  halo: { text: 'SERVICES' },
  custom: { get text() { return tr('shared.newc.services'); } },
  posy: { lead: 'the', get text() { return tr('shared.newc.services'); } },
  riviera: { get text() { return tr('shared.newc.services'); } },
  noir: { get text() { return tr('shared.newc.services'); } },
  muse: { lead: 'the', get text() { return tr('shared.newc.services'); } },
  retreat: { get text() { return tr('shared.newc.services'); } },
  bonbon: { get text() { return tr('shared.newc.services'); } },
  ledger: { get text() { return tr('shared.newc.services'); } },
  portfolio: { get text() { return tr('shared.newc.services'); } },
  atelier: { get text() { return tr('shared.newc.services'); } },
  pinboard: { get text() { return tr('shared.newc.services'); } },
  poster: { lead: 'The', get text() { return tr('shared.newc.services'); } },
  hibiscus: { lead: 'The', get text() { return tr('shared.newc.services'); } },
  storefront: { lead: 'The', get text() { return tr('shared.newc.services'); } },
  orbit: { text: 'S E R V I C E S' },
  typeblock: { text: 'SERVICES' },
  filmstrip: { lead: '03', text: 'SERVICES' },
  neon: { text: 'services' },
  capsule: { text: 'services' },
  moodboard: { text: 'THE SERVICES' },
  latte: { get text() { return tr('shared.newc.services'); } },
  raw: { lead: '03', text: 'SERVICES' },
  lookbook: { lead: 'THE LOOKS', text: 'SERVICES' },
  coverStory: { text: 'Contents' },
  monogram: { get text() { return tr('shared.newc.services'); } },
  monogramRows: { get text() { return tr('shared.newc.services'); } },
  letterhead: { lead: '03', text: 'SERVICES' },
  outline: { lead: 'The', text: 'SERVICES' },
  flourish: { get text() { return tr('shared.newc.services'); } },
  planner: { get text() { return tr('shared.newc.services'); } },
  artist: { lead: 'The', text: 'SERVICES' },
  established: { lead: 'Treatments', text: 'THE MENU' },
  chrome: { text: 'the menu.' },
  tornPaper: { lead: 'THE', text: 'MENU' },
  chromeDoll: { text: 'Services' },
  object: { text: 'Services' },
  stepped: { text: 'SERVICES' },
  desktop: { text: 'services.txt' },
  collage: { text: 'BOOK A SERVICE' },
  crossover: { lead: 'Menu', text: 'THE' },
  velvet: { lead: 'THE', text: 'SERVICES' },
  typeset: { text: 'BOOK A SERVICE' },
  serenade: { text: 'The Services' },
  statement: { lead: 'Service', text: 'BOOK A' },
  glam: { text: 'CHOOSE YOUR SERVICE' },
  haze: { lead: 'Book your', text: 'SERVICE' },
  bentoBox: { text: 'SERVICES' },
  arc: { text: 'SERVICES' },
  blur: { text: 'SERVICES' },
  signpost: { lead: 'THE', text: 'MENU' },
  mosaic: { text: 'SERVICES' },
  cocoa: { text: 'Treatments' },
  bulletin: { text: 'services' },
  blush: { text: 'SERVICES' },
  maison: { text: 'The menu' },
  tonal: { text: 'the menu' },
  glaze: { text: 'The menu' },
  plush: { lead: 'Booking', text: 'policies' },
  afterDark: { lead: 'Booking', text: 'Policy' },
  zebra: { text: 'Questions' },
  billboard: { text: 'SERVICES' },
  afterglow: { lead: 'booking', text: 'policies' },
  pinstripe: { lead: 'BOOKING', text: 'Policies' },
  zine: { lead: 'THE', text: 'MENU' },
  parlour: { text: 'POLICIES' },
  linen: { lead: 'Pick your', text: 'next look.' },
  salon: { text: 'POLICIES' },
  teahouse: { text: 'services' },
  brandBoard: { text: 'SERVICES' },
  reel: { lead: 'Recent', text: 'WORK' },
  spotlight: { lead: 'the', text: 'MENU' },
  backdrop: { text: 'SERVICES' },
};

/** A tiny drawing of the profile top and one section in this style.
 *  Memoised: its props hold still while the provider taps through styles, so
 *  the 79 drawings in the picker and the Preview's column don't redraw. */
export const MiniProfile = React.memo(function MiniProfile({
  style,
  gradient,
  accent,
  sheet,
  cardColour,
  backgroundImage,
}: {
  style: PageStyle;
  gradient: readonly string[];
  accent: string;
  sheet: string;
  cardColour: string;
  backgroundImage: string | null;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Sheer: on the profile the veil runs down the whole page and every section
  // sits on dark glass (veilPageTheme), so the thumbnail draws it that way too,
  // not as a dark top over a pale page.
  const veilPage = style.veilPage === true;
  const pageColour = style.barePage ? gradient[0] ?? sheet : sheet;
  const ink = veilPage || isDarkColor(pageColour) ? '#F2EDEA' : '#26201E';
  const gazetteInk = isDarkColor(cardColour) ? '#FFFFFF' : '#1F1D1A';
  const line = withAlpha(ink, 0.18);
  const heroColours = (gradient.length >= 2 ? [gradient[0], gradient[1]] : [accent, sheet]) as [string, string];
  const heading = MINI_HEADING[style.key];
  const photoFill = blend(accent, '#FFFFFF', 0.55);

  // The divider the profile draws above a section heading.
  const dividerNode = (() => {
    switch (style.divider) {
      case 'wave':
        return (
          <Svg width={34} height={5} viewBox="0 0 34 5" style={mini.divider}>
            <Path d="M0 2.5 Q4.25 0 8.5 2.5 T17 2.5 T25.5 2.5 T34 2.5" stroke={accent} strokeWidth={1.2} fill="none" />
          </Svg>
        );
      case 'line':
        return <View style={[mini.divider, mini.dividerLine, { backgroundColor: withAlpha(accent, 0.7) }]} />;
      case 'stars':
        return <Text style={[mini.divider, mini.dividerGlyph, { color: accent }]}>✦ ✦ ✦</Text>;
      case 'sparkles':
        return (
          <Svg width={40} height={9} viewBox="0 0 40 9" style={mini.divider}>
            <Path d="M5 5 C 9 1, 31 0, 35 3.5 C 38 6, 30 8.5, 20 8.5 C 10 8.5, 2 7, 6 3" stroke={accent} strokeWidth={0.9} fill="none" />
          </Svg>
        );
      case 'dots':
        return (
          <View style={[mini.divider, mini.dividerDots]}>
            {[0, 1, 2].map(i => <View key={i} style={[mini.dividerDot, { backgroundColor: accent }]} />)}
          </View>
        );
      default:
        return null;
    }
  })();

  // Work first (Posy, Noir): a row of their photos in the style's own layout.
  const photoRow = (() => {
    switch (style.photoLayout) {
      case 'pins':
        return (
          <View style={[mini.photoRow, { alignItems: 'flex-start', gap: 4, paddingVertical: 3 }]}>
            {[25, 18, 28].map((height, i) => (
              <View key={i} style={{ flex: 1, height, borderRadius: 7, backgroundColor: photoFill }} />
            ))}
          </View>
        );
      case 'portfolioWall':
        return (
          <View style={[mini.photoRow, { alignItems: 'center', gap: 3, paddingVertical: 3 }]}>
            {[18, 27, 18].map((height, i) => (
              <View key={i} style={{ flex: 1, height, borderRadius: 3, backgroundColor: photoFill }} />
            ))}
          </View>
        );
      case 'arches':
        return (
          <View style={mini.photoRow}>
            {[0, 1, 2].map(i => <View key={i} style={[mini.archPhoto, { backgroundColor: photoFill }]} />)}
          </View>
        );
      case 'polaroids':
        return (
          <View style={mini.photoRow}>
            {[-4, 3, -2].map((tilt, i) => (
              <View key={i} style={[mini.polaroidPrint, { transform: [{ rotate: `${tilt}deg` }] }]}>
                <View style={[mini.polaroidPrintPhoto, { backgroundColor: photoFill }]} />
              </View>
            ))}
          </View>
        );
      case 'feature':
        return (
          <View style={mini.photoRow}>
            <View style={[mini.featureBig, { backgroundColor: photoFill }]} />
            <View style={mini.featureSide}>
              <View style={[mini.featureSmall, { backgroundColor: photoFill }]} />
              <View style={[mini.featureSmall, { backgroundColor: photoFill }]} />
            </View>
          </View>
        );
      case 'taped':
        return (
          <View style={[mini.photoRow, { justifyContent: 'center', gap: 8, paddingVertical: 4 }]}>
            {[-4, 4].map((tilt, i) => (
              <View key={i} style={[mini.polaroidPrint, { width: 26, transform: [{ rotate: `${tilt}deg` }] }]}>
                <View style={[mini.polaroidPrintPhoto, { backgroundColor: photoFill }]} />
                <View style={mini.tape} />
              </View>
            ))}
          </View>
        );
      case 'swipe':
        return (
          <View style={[mini.photoRow, mini.swipeRow]}>
            {[0, 1, 2, 3].map(i => <View key={i} style={[mini.swipePhoto, { backgroundColor: photoFill }]} />)}
          </View>
        );
      default:
        return (
          <View style={mini.photoRow}>
            <View style={[mini.masonryPhoto, mini.masonryTall, { backgroundColor: photoFill }]} />
            <View style={[mini.masonryPhoto, { backgroundColor: photoFill }]} />
          </View>
        );
    }
  })();

  // A service card's inside in the style's service layout: Posy's tiles (the
  // photo on top), Riviera's wide photo cards, Muse's printed menu line.
  const serviceInside = (() => {
    switch (style.serviceLayout) {
      case 'works':
        // Custom's The Works: "No. 1", an italic name, a big serif price.
        return (
          <>
            <View style={[mini.bar, { width: '30%', backgroundColor: withAlpha(ink, 0.3) }]} />
            <View style={[mini.bar, { backgroundColor: withAlpha(ink, 0.55) }]} />
          </>
        );
      case 'osRows':
        // Desktop: a row in a window, a small chrome pill.
        return (
          <View style={mini.menuLine}>
            <View style={[mini.bar, { flex: 1, backgroundColor: withAlpha(ink, 0.5) }]} />
            <View style={mini.osPill} />
          </View>
        );
      case 'stepRows':
        // Stepped: a big outlined number, the name, a solid block Book.
        return (
          <View style={mini.menuLine}>
            <View style={[mini.stepNumber, { borderColor: ink }]} />
            <View style={[mini.bar, { flex: 1, backgroundColor: withAlpha(ink, 0.5) }]} />
            <View style={[mini.squareBook, { backgroundColor: ink }]} />
          </View>
        );
      case 'specRows':
        // Raw: bold caps, typewriter price, a square Book.
        return (
          <View style={mini.menuLine}>
            <View style={[mini.bar, { flex: 1, backgroundColor: withAlpha(ink, 0.5) }]} />
            <View style={[mini.squareBook, { backgroundColor: accent }]} />
          </View>
        );
      case 'lookTiles':
        // Lookbook: the service's photo the full width.
        return (
          <>
            <View style={[mini.photoCardPhoto, mini.lookPhoto, { backgroundColor: photoFill }]} />
            <View style={[mini.bar, { backgroundColor: line }]} />
          </>
        );
      case 'slots':
        // Planner: the length on the left, then a card with an accent edge.
        return (
          <View style={mini.menuLine}>
            <View style={[mini.slotTime, { backgroundColor: withAlpha(ink, 0.4) }]} />
            <View style={[mini.slotCard, { borderLeftColor: accent, backgroundColor: cardColour }]} />
          </View>
        );
      case 'contents':
        // Cover Story: the number in a heavy serif, then the name.
        return (
          <View style={mini.menuLine}>
            <Text style={[mini.contentsNumber, { color: accent }]}>01</Text>
            <View style={[mini.bar, { flex: 1, backgroundColor: line }]} />
            <View style={[mini.outlineBook, { borderColor: ink }]} />
          </View>
        );
      case 'tiles':
        return (
          <>
            <View style={[mini.tilePhoto, { backgroundColor: photoFill }]} />
            <View style={[mini.bar, { backgroundColor: line }]} />
          </>
        );
      case 'photoCards':
        return (
          <>
            <View style={[mini.photoCardPhoto, { backgroundColor: photoFill }]} />
            <View style={[mini.bar, { backgroundColor: line }]} />
          </>
        );
      case 'pillMenu':
        return (
          <View style={mini.menuLine}>
            <View style={[mini.pillName, { backgroundColor: accent }]} />
            <View style={[mini.bar, mini.menuPrice, { backgroundColor: line }]} />
          </View>
        );
      case 'capsMenu':
        return (
          <View style={mini.menuLine}>
            <View style={[mini.capsName, { backgroundColor: ink }]} />
            <View style={[mini.bar, mini.menuPrice, { backgroundColor: line }]} />
          </View>
        );
      case 'spotlight':
        return (
          <View style={mini.menuLine}>
            <View style={[mini.plate, { backgroundColor: photoFill }]} />
            <View style={[mini.bar, { flex: 1, backgroundColor: line }]} />
            <View style={[mini.arrowPill, { backgroundColor: accent }]} />
          </View>
        );
      case 'archTiles':
        return (
          <>
            <View style={[mini.archFrame, { backgroundColor: withAlpha(accent, 0.18) }]}>
              <View style={[mini.archFramePhoto, { backgroundColor: photoFill }]} />
            </View>
            <View style={[mini.bar, { backgroundColor: line }]} />
          </>
        );
      case 'afterglowCards': {
        // Afterglow: a soft raised card with an outlined pill.
        const glow = afterglowColours(accent, sheet);
        return (
          <View style={[mini.afterglowCard, { backgroundColor: glow.card }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: glow.heavy }]} />
            <View style={[mini.afterglowPill, { borderColor: glow.heavy }]} />
          </View>
        );
      }
      case 'zineStrips': {
        // Zine: a strip of pale paper with a round sticker.
        const z = zineColours(accent, sheet);
        return (
          <View style={[mini.zineStrip, { backgroundColor: ZINE_PAPER }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: '#151517' }]} />
            <View style={[mini.zineSticker, { backgroundColor: z.second }]} />
          </View>
        );
      }
      case 'salonCards': {
        // Salon: an outlined card with a coloured tag, its photo side in the nude of the reference.
        const c = salonColours(accent, sheet);
        return (
          <View style={[mini.salonCard, { borderColor: c.rule, backgroundColor: c.card }]}>
            <View style={mini.salonWords}>
              <View style={[mini.salonTag, { backgroundColor: c.tones[2].tag }]} />
              <View style={[mini.bar, { width: '70%', backgroundColor: c.ink }]} />
            </View>
            <View style={[mini.salonPhoto, { backgroundColor: c.tones[0].tint[1] }]} />
          </View>
        );
      }
      case 'teahouseRows': {
        // Teahouse: a row on the brown panel, the name over its length, the price in their colour.
        const t = teahouseColours(accent, sheet);
        return (
          <View style={[mini.teahouseRow, { backgroundColor: t.panel }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: t.onPanel.name }]} />
            <View style={[mini.teahousePrice, { backgroundColor: t.onPanel.price }]} />
          </View>
        );
      }
      case 'linenSwipe': {
        // Linen: one framed photo card, the ones either side leaning away behind it.
        const l = linenColours(accent, sheet);
        return (
          <View style={mini.linenSwipe}>
            <View style={[mini.linenSide, { backgroundColor: l.frame }]} />
            <View style={[mini.linenCard, { backgroundColor: l.frame, borderColor: l.frame }]} />
            <View style={[mini.linenSide, { backgroundColor: l.frame }]} />
          </View>
        );
      }
      case 'brandRows': {
        // Brand board: a ruled row, the name and an arrow in their colour.
        const b = brandBoardColours(sheet, null, accent);
        return (
          <View style={[mini.brandRow, { borderBottomColor: b.line }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: b.ink }]} />
            <View style={[mini.brandArrow, { backgroundColor: b.label }]} />
          </View>
        );
      }
      case 'parlourRadios': {
        // Parlour: a round button beside the name, as on a form.
        const p = parlourColours(accent, sheet);
        return (
          <View style={mini.parlourRow}>
            <View style={[mini.parlourRadio, { borderColor: p.accent, backgroundColor: p.dark ? p.dot : 'transparent' }]} />
            <View style={[mini.bar, { flex: 1, backgroundColor: p.ink }]} />
          </View>
        );
      }
      case 'pinstripeRows': {
        // Pinstripe: an outlined box with a dashed pill.
        const pin = pinstripeColours(accent, sheet);
        return (
          <View style={[mini.zebraRow, { borderColor: pin.line, backgroundColor: pin.card }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: pin.ink }]} />
            <View style={[mini.pinstripePill, { borderColor: pin.ink }]} />
          </View>
        );
      }
      case 'zebraRows': {
        // Zebra: an outlined row on paper with an arrow at the end.
        const zebra = zebraColours(accent, sheet);
        return (
          <View style={[mini.zebraRow, { borderColor: zebra.ink, backgroundColor: zebra.card }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: zebra.ink }]} />
            <Text style={[mini.zebraArrow, { color: zebra.ink }]}>→</Text>
          </View>
        );
      }
      case 'afterDarkArches':
        // After Dark: the same arches as fine outlines in the ink.
        return (
          <>
            <View style={[mini.archFrame, { backgroundColor: 'transparent', borderWidth: 1, borderColor: withAlpha(ink, 0.35) }]}>
              <View style={[mini.archFramePhoto, { backgroundColor: photoFill }]} />
            </View>
            <View style={[mini.bar, { backgroundColor: line }]} />
          </>
        );
      case 'taggedRows':
        // Moodboard: the name, the price.
        return (
          <View style={mini.menuLine}>
            <View style={[mini.bar, { flex: 1, backgroundColor: line }]} />
            <View style={[mini.bar, mini.menuPrice, { backgroundColor: line }]} />
          </View>
        );
      case 'backdropRows':
        // Backdrop: a row of tall cards running off the edge.
        return (
          <View style={mini.backdropCards}>
            {[0, 1, 2].map(i => (
              <View key={i} style={[mini.backdropCard, { backgroundColor: blend(accent, '#FFFFFF', 0.45 + i * 0.12) }]} />
            ))}
          </View>
        );
      case 'satinMenu':
        // Spotlight: a serif name, the price in the accent, a square Book.
        return (
          <View style={[mini.menuLine, { borderBottomWidth: 1, borderBottomColor: withAlpha(ink, 0.2), paddingBottom: 3 }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: withAlpha(ink, 0.6) }]} />
            <View style={[mini.bar, mini.menuPrice, { backgroundColor: accent }]} />
            <View style={[mini.squareBook, { backgroundColor: accent }]} />
          </View>
        );
      case 'maisonMenu':
        // Maison: rows over fine rules, a small square outline for BOOK.
        return (
          <View>
            {[0, 1].map(i => (
              <View key={i} style={[mini.menuLine, { borderBottomWidth: 1, borderBottomColor: withAlpha(ink, 0.2), paddingBottom: 3, marginBottom: 3 }]}>
                <View style={[mini.bar, { flex: 1, backgroundColor: withAlpha(ink, 0.55) }]} />
                <View style={[mini.maisonBook, { borderColor: ink }]} />
              </View>
            ))}
          </View>
        );
      case 'tonalCards': {
        // Tonal: soft cards side by side, a big word, a photo and a full pill.
        const tone = tonalColours(accent, sheet);
        return (
          <View style={mini.tonalCards}>
            {[0, 1].map(i => (
              <View key={i} style={[mini.tonalCard, { backgroundColor: tone.card }]}>
                <View style={[mini.bar, mini.tonalWord, { backgroundColor: tone.ink }]} />
                <View style={[mini.tonalPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.45) }]} />
                <View style={[mini.tonalPill, { borderColor: tone.ink }]} />
              </View>
            ))}
          </View>
        );
      }
      case 'glazeRail': {
        // Glaze: tabs with degree marks over small white product cards, each with a round +.
        const glaze = glazeColours(accent, sheet);
        return (
          <View style={[mini.glazePanel, { backgroundColor: glaze.card, borderColor: glaze.line }]}>
            <View style={mini.glazeTabs}>
              <View style={[mini.bar, { width: '30%', backgroundColor: glaze.ink }]} />
              <View style={[mini.bar, { width: '24%', backgroundColor: withAlpha(glaze.ink, 0.35) }]} />
            </View>
            <View style={mini.glazeCards}>
              {[0, 1, 2].map(i => (
                <View key={i} style={[mini.glazeCard, { backgroundColor: glaze.white }]}>
                  <View style={[mini.glazePhoto, { backgroundColor: glaze.tile }]} />
                  <View style={mini.glazeFoot}>
                    <View style={[mini.bar, { width: '45%', backgroundColor: withAlpha(glaze.ink, 0.6) }]} />
                    <View style={[mini.glazePlus, { backgroundColor: glaze.ink }]} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        );
      }
      case 'plushPills': {
        // Plush: pills two across, filled in their colour and outlined in turn.
        const plush = plushColours(accent, sheet);
        return (
          <View style={mini.plushPills}>
            {[0, 1, 2, 3].map(i => (
              <View key={i} style={[mini.plushPill, { borderColor: plush.text }, (i === 1 || i === 2) && { backgroundColor: plush.fur, borderColor: plush.fur }]}>
                <View style={[mini.bar, { width: '60%', backgroundColor: i === 1 || i === 2 ? plush.onFur : ink }]} />
              </View>
            ))}
          </View>
        );
      }
      case 'reelRows': {
        // Reel: heavy caps over a small line, a fine rule, an outlined pill in their colour.
        const reel = reelColours(accent, sheet);
        return (
          <View style={{ gap: 3 }}>
            {[0, 1].map(i => (
              <View key={i} style={[mini.menuLine, { borderBottomWidth: 1, borderBottomColor: withAlpha(ink, 0.15), paddingBottom: 3 }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={[mini.bar, { width: '55%', height: 5, backgroundColor: ink }]} />
                  <View style={[mini.bar, { width: '35%', backgroundColor: withAlpha(ink, 0.4) }]} />
                </View>
                <View style={[mini.reelBook, { borderColor: reel.script }]} />
              </View>
            ))}
          </View>
        );
      }
      case 'bulletinRows':
        // Bulletin: rounded rows outlined in the ink, a heavy price beside an ink pill.
        return (
          <View style={{ gap: 3 }}>
            {[0, 1].map(i => (
              <View key={i} style={[mini.bulletinRow, { borderColor: ink }]}>
                <View style={[mini.bar, { width: '45%', backgroundColor: ink }]} />
                <View style={[mini.bulletinBook, { backgroundColor: ink }]} />
              </View>
            ))}
          </View>
        );
      case 'blushBoxes': {
        // Blush: boxes two across, filled and outlined in turn, a small pill in each.
        const blush = blushColours(accent, sheet);
        return (
          <View style={mini.blushGrid}>
            {[0, 1, 2, 3].map(i => (
              <View key={i} style={[mini.blushBox, blushFilled(i) ? { backgroundColor: blush.card } : { borderWidth: 1.5, borderColor: blush.card }]}>
                <View style={[mini.bar, { width: '60%', backgroundColor: blushFilled(i) ? blush.onCard : blush.title }]} />
                <View style={[mini.blushPill, { backgroundColor: blushFilled(i) ? blush.onCard : blush.card }]} />
              </View>
            ))}
          </View>
        );
      }
      case 'cocoaRounds':
        // Cocoa: on the cocoa band, round photos in cream rings swapping sides, a cream BOOK tab.
        return (
          <View style={mini.cocoaBand}>
            {[0, 1].map(i => (
              <View key={i} style={[mini.cocoaRow, i % 2 === 1 && { flexDirection: 'row-reverse' }]}>
                <View style={[mini.cocoaRound, { backgroundColor: blend(accent, '#2A2420', 0.3 + i * 0.2) }]} />
                <View style={{ flex: 1, gap: 2, alignItems: i % 2 === 1 ? 'flex-end' : 'flex-start' }}>
                  <View style={[mini.bar, { width: '60%', backgroundColor: withAlpha('#F7EADF', 0.7) }]} />
                  <View style={mini.cocoaTab} />
                </View>
              </View>
            ))}
          </View>
        );
      case 'mosaicTiles':
        // Mosaic: two tall square-cornered photos, a caps name and a small outlined BOOK under each.
        return (
          <View style={mini.mosaicTiles}>
            {[0, 1].map(i => (
              <View key={i} style={{ flex: 1, gap: 2 }}>
                <View style={[mini.mosaicTilePhoto, { backgroundColor: blend(accent, '#2A2420', 0.35 + i * 0.15) }]} />
                <View style={mini.mosaicTileFoot}>
                  <View style={[mini.bar, { width: '50%', backgroundColor: ink }]} />
                  <View style={[mini.mosaicBook, { borderColor: ink }]} />
                </View>
              </View>
            ))}
          </View>
        );
      case 'signposts':
        // Signpost: each service under a cream pill on a line, swapping sides.
        return (
          <View style={{ gap: 5 }}>
            {[0, 1].map(i => (
              <View key={i} style={[mini.signpostPost, i === 1 && { flexDirection: 'row-reverse' }]}>
                <View style={[mini.signpostSign, { backgroundColor: signpostColours(accent, sheet).pill }]} />
                <View style={[mini.signpostLine, { backgroundColor: withAlpha(ink, 0.45) }]} />
              </View>
            ))}
          </View>
        );
      case 'blurRows':
        // Blur: rows under fine rules, the name heavy, "book" circled in the accent.
        return (
          <View>
            {[0, 1].map(i => (
              <View key={i} style={[mini.blurRow, { borderBottomColor: withAlpha(ink, 0.25) }]}>
                <View style={[mini.bar, { width: '45%', backgroundColor: ink }]} />
                <View style={[mini.blurRing, { borderColor: accent }]} />
              </View>
            ))}
          </View>
        );
      case 'arcPlans':
        // Arc: three cards side by side like price plans, a small pill on each.
        return (
          <View style={{ flexDirection: 'row', gap: 3 }}>
            {[0, 1, 2].map(i => (
              <View key={i} style={[mini.arcPlan, { borderColor: withAlpha(ink, 0.2), backgroundColor: isDarkColor(sheet) ? blend(sheet, '#FFFFFF', 0.04) : '#FFFFFF' }]}>
                <View style={[mini.bar, { width: '70%', backgroundColor: ink }]} />
                <View style={[mini.arcPlanPill, { backgroundColor: accent }]} />
              </View>
            ))}
          </View>
        );
      case 'bentoMenu':
        // Bento: each service a rounded outlined tile, its name in the accent.
        return (
          <View style={mini.bentoList}>
            {[0, 1].map(i => (
              <View key={i} style={[mini.bentoTile, { borderColor: isDarkColor(sheet) ? accent : ink }]}>
                <View style={[mini.bar, { width: '55%', backgroundColor: accent }]} />
              </View>
            ))}
          </View>
        );
      case 'hazeMenu':
        // Haze: two across, a name and its price on one line, a thin pill under.
        return (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[0, 1].map(i => (
              <View key={i} style={{ flex: 1, gap: 3 }}>
                <View style={mini.menuLine}>
                  <View style={[mini.bar, { flex: 1, backgroundColor: withAlpha(ink, 0.5) }]} />
                  <View style={[mini.bar, mini.menuPrice, { backgroundColor: withAlpha(ink, 0.5) }]} />
                </View>
                <View style={{ height: 5, borderRadius: 3, backgroundColor: ink }} />
              </View>
            ))}
          </View>
        );
      case 'glamRows':
        // Glam: a box outlined in their colour like its policy capsules (in
        // the ink for Custom's Square Boxes), the name, a softly rounded Book.
        return (
          <View style={[mini.menuLine, { borderWidth: 1, borderColor: style.policies === 'glamCapsules' ? glamLine(accent, sheet) : ink, borderRadius: style.policies === 'glamCapsules' ? 5 : 0, paddingVertical: 4, paddingHorizontal: 5 }]}>
            <View style={[mini.bar, { flex: 1, backgroundColor: withAlpha(ink, 0.6) }]} />
            <View style={[mini.statementBook, { backgroundColor: accent, borderRadius: 3 }]} />
          </View>
        );
      case 'statementRows':
        // Statement: a heavy name over a small line, a thick ink rule over it, an ink pill.
        return (
          <View style={[mini.menuLine, { borderTopWidth: 2, borderTopColor: ink, paddingTop: 4 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={[mini.bar, { width: '55%', height: 5, backgroundColor: ink }]} />
              <View style={[mini.bar, { width: '35%', backgroundColor: withAlpha(ink, 0.4) }]} />
            </View>
            <View style={[mini.statementBook, { backgroundColor: ink }]} />
          </View>
        );
      case 'menu':
        return (
          <View style={mini.menuLine}>
            <View style={[mini.bar, mini.menuName, { backgroundColor: line }]} />
            <View style={[mini.menuLeader, { borderBottomColor: withAlpha(ink, 0.35) }]} />
            <View style={[mini.bar, mini.menuPrice, { backgroundColor: line }]} />
          </View>
        );
      default:
        return null;
    }
  })();

  const logo = (() => {
    switch (style.logo) {
      case 'arch':
        return <View style={[mini.logo, mini.logoArch, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />;
      case 'polaroid':
        return (
          <View style={mini.polaroid}>
            <View style={[mini.polaroidPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
          </View>
        );
      case 'doubleRing':
        return (
          <View style={mini.doubleRing}>
            <View style={[mini.logo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
          </View>
        );
      case 'glossRing':
        return (
          <LinearGradient colors={['#FFFFFF', blend(accent, '#FFFFFF', 0.45), '#FFFFFF']} style={mini.glossRing}>
            <View style={[mini.logo, mini.logoNoRim, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
          </LinearGradient>
        );
      case 'tilted':
        return <View style={[mini.logo, mini.logoTilted, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />;
      case 'accentRing':
        return (
          <View style={[mini.ring, { borderColor: accent }]}>
            <View style={[mini.logo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
          </View>
        );
      case 'rounded':
        return <View style={[mini.logo, mini.logoNoRim, mini.logoRounded, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />;
      case 'sharp':
        return <View style={[mini.logo, mini.logoNoRim, mini.logoSharp, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />;
      case 'mat':
        return (
          <View style={mini.matFrame}>
            <View style={[mini.matPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
          </View>
        );
      default:
        return <View style={[mini.logo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />;
    }
  })();

  const headingNode = (() => {
    switch (style.heading) {
      case 'railCaps':
        // Stepped: the title is on the rail beside the services (below).
      case 'osBar':
        // Desktop: the title is in the window's bar round the services (below).
        return null;
      case 'velvetTab':
        // Velvet: the title in an outlined pill, light then bold caps.
        return (
          <View style={[mini.velvetPill, { borderColor: withAlpha(ink, 0.7) }]}>
            <Text style={[mini.velvetText, { color: ink }]} numberOfLines={1}>
              <Text style={mini.velvetLead}>{heading.lead} </Text>{heading.text}
            </Text>
          </View>
        );
      case 'scriptTab':
        // Serenade: the title in script in an outlined pill.
        return (
          <View style={[mini.velvetPill, { borderColor: withAlpha(ink, 0.7) }]}>
            <Text style={withScriptRoom([mini.scriptTabText, { color: accent }])} numberOfLines={1}>{heading.text}</Text>
          </View>
        );
      case 'galleryBand':
        // Letterhead: spaced serif caps on a soft band of the accent, its number on the right.
        return (
          <View style={[mini.galleryBand, { backgroundColor: withAlpha(accent, 0.12) }]}>
            <Text style={[mini.galleryTitle, { color: ink }]} numberOfLines={1}>{heading.text}</Text>
            <Text style={[mini.galleryNumber, { color: accent }]}>{heading.lead}</Text>
          </View>
        );
      case 'rawIndex':
        return (
          <View style={mini.rawRow}>
            <Text style={[mini.rawTitle, { color: ink }]}>{heading.text}</Text>
            <Text style={[mini.rawNumber, { color: accent }]}>{heading.lead}</Text>
          </View>
        );
      case 'lookLabel':
        return (
          <View>
            <Text style={[mini.lookLabel, { color: accent }]}>{heading.lead}</Text>
            <Text style={[mini.lookTitle, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'plannerTab':
        return (
          <View style={[mini.plannerRow, { borderBottomColor: withAlpha(ink, 0.3) }]}>
            <Text style={withScriptRoom([mini.plannerTitle, { color: ink }])}>{heading.text}</Text>
            <View style={[mini.plannerLabel, { backgroundColor: withAlpha(ink, 0.35) }]} />
          </View>
        );
      case 'swashScript':
        return (
          <View style={mini.swashStack}>
            <Text style={withScriptRoom([mini.swashTitle, { color: ink }])}>{heading.text}</Text>
            <View style={[mini.swashBar, { backgroundColor: withAlpha(ink, 0.6) }]} />
          </View>
        );
      case 'mastRule':
        return (
          <View style={mini.mastStack}>
            <Text style={[mini.mastTitle, { color: ink }]}>{heading.text}</Text>
            <View style={[mini.mastThick, { backgroundColor: ink }]} />
            <View style={[mini.mastThin, { backgroundColor: ink }]} />
          </View>
        );
      case 'bigLower':
        return <Text style={[mini.bigLower, { color: ink }]}>{heading.text}</Text>;
      case 'scriptPair':
        return (
          <View style={mini.pair}>
            <Text style={withScriptRoomOnLine([mini.script, { color: ink }])}>{heading.lead}</Text>
            <Text style={[mini.serif, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'capsScript':
        return (
          <View style={mini.pairLeft}>
            <Text style={[mini.caps, { color: accent }]}>{heading.lead}</Text>
            <Text style={withScriptRoomOnLine([mini.capsScript, { color: accent }])}>{heading.text}</Text>
          </View>
        );
      case 'spacedCaps':
        return <Text style={[mini.spaced, { color: withAlpha(ink, 0.7) }]}>{heading.text}</Text>;
      case 'bubbly':
        return <Text style={[mini.bubbly, { color: accent }]}>{heading.text}</Text>;
      case 'legend':
        return null;
      case 'dotCaps':
        return (
          <Text style={[mini.dotLight, { color: ink }]} numberOfLines={1}>
            {heading.lead} <Text style={mini.dotBold}><Text style={{ color: accent }}>{tr('shared.becca.hero.greetingAfter')}</Text>{heading.text}</Text>
          </Text>
        );
      case 'italicCaps':
        return (
          <View style={mini.stack}>
            <Text style={[mini.italic, { color: accent }]}>{heading.lead}</Text>
            <Text style={[mini.cinzel, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'layered':
        return (
          <View style={mini.stack}>
            <Text style={withScriptRoom([mini.vibes, { color: accent }])}>{heading.lead}</Text>
            <Text style={[mini.montserrat, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'groovy':
        return <Text style={[mini.groovy, { color: ink }]}>{heading.text}</Text>;
      case 'serifTitle':
        return <Text style={[mini.serifTitle, { color: ink }]}>{heading.text}</Text>;
      case 'condensed':
        return <Text style={[mini.condensed, { color: ink }]}>{heading.text}</Text>;
      case 'appBold':
        return <Text style={[mini.appBold, { color: ink }]}>{heading.text}</Text>;
      case 'gridIndex':
        return (
          <View style={mini.indexRow}>
            <Text style={[mini.gridNumber, { color: accent }]}>{heading.lead}</Text>
            <Text style={[mini.appBold, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'indexed':
        return (
          <View style={mini.indexRow}>
            <Text style={[mini.indexNumber, { color: accent }]}>{heading.lead}</Text>
            <Text style={[mini.indexTitle, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'labelCaps':
        return <Text style={[mini.labelCaps, { color: ink }]}>{heading.text}</Text>;
      case 'quietCaps':
        return <Text style={[mini.quietCaps, { color: ink }]}>{heading.text}</Text>;
      case 'sheerCaps':
        return <Text style={[mini.sheerCaps, { color: ink }]}>{heading.text}</Text>;
      case 'embossCaps':
        // Caps a shade off the paper with a shaded edge, as on the profile.
        return (
          <Text style={[mini.embossCaps, { color: pressedFace(sheet), textShadowColor: withAlpha(isDarkColor(sheet) ? '#000000' : '#463428', 0.45) }]}>
            {heading.text}
          </Text>
        );
      case 'engravedCaps':
        return <Text style={[mini.engravedCaps, { color: ink }]}>{heading.text}</Text>;
      case 'stickerCaps':
        // Torn Paper: chunky caps, the rest in the accent.
        return (
          <Text style={[mini.stickerCaps, { color: ink }]}>
            {`${heading.lead ?? ''} `}<Text style={{ color: accent }}>{heading.text}</Text>
          </Text>
        );
      case 'objectTitle':
        // Object: a big condensed title, a drop of chrome and a number on the right.
        return (
          <View style={mini.objectRow}>
            <Text style={[mini.objectTitle, { color: ink }]}>{heading.text}</Text>
            <ChromeDrop size={6} />
          </View>
        );
      case 'dollScript':
        // Chrome Doll: a script title in pale chrome tinted with the accent, rimmed in dark ink.
        return <ChromeText text={heading.text} fontFamily="Parisienne-Regular" fontSize={16} advance={0.42} lineRatio={1.5} descent={PARISIENNE_DESCENT} stops={dollStops(accent)} outline="#1C1E22" depth={1} />;
      case 'chromeRule':
      {
        // Chrome: an italic title between two lit neon lines.
        const { tube, glow } = chromeGlow(accent, veilPage || isDarkColor(sheet));
        const line = [mini.chromeLine, { backgroundColor: tube }, glowShadow(glow, 0.4)];
        return (
          <View style={mini.chromeRow}>
            <View style={line} />
            <Text style={[mini.chromeTitle, { color: ink }]}>{heading.text}</Text>
            <View style={line} />
          </View>
        );
      }
      case 'backdropRule':
        // Backdrop: small spaced capitals over a fine rule.
        return (
          <View style={[mini.backdropTitle, { borderBottomColor: withAlpha(ink, 0.25) }]}>
            <Text style={[mini.backdropTitleText, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'spotlightScript':
        // Spotlight: a script word in the accent over serif capitals.
        return (
          <View>
            <Text style={withScriptRoom([mini.spotScript, { color: accent }])}>{heading.lead}</Text>
            <Text style={[mini.spotCaps, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'tonalLower':
        // Tonal: bold lowercase, centred.
        return <Text style={[mini.tonalTitle, { color: tonalColours(accent, sheet).ink }]} numberOfLines={1}>{heading.text}</Text>;
      case 'afterglowPair': {
        // Afterglow: a chunky word, the handwriting across its foot.
        const glow = afterglowColours(accent, sheet);
        return (
          <View style={mini.afterglowPair}>
            <Text style={[mini.afterglowHeavy, { color: glow.heavy }]} numberOfLines={1}>{heading.lead}</Text>
            <Text style={withScriptRoom([mini.afterglowScript, { color: glow.script, textShadowColor: glow.glow }])} numberOfLines={1}>{heading.text}</Text>
          </View>
        );
      }
      case 'zineCaps': {
        // Zine: heavy capitals, the last word in their colour.
        const z = zineColours(accent, sheet);
        return (
          <Text style={[mini.zineCaps, { color: z.heavy }]} numberOfLines={1}>
            {`${heading.lead ?? ''} `}<Text style={{ color: z.accent }}>{heading.text}</Text>
          </Text>
        );
      }
      case 'salonLabel':
        // Salon: small spaced capitals on the left, in a soft ink.
        return <Text style={[mini.salonLabel, { color: salonColours(accent, sheet).soft }]} numberOfLines={1}>{heading.text}</Text>;
      case 'teahouseLower':
        // Teahouse: lowercase rounded type in their colour.
        return <Text style={[mini.teahouseTitle, { color: teahouseColours(accent, sheet).title }]} numberOfLines={1}>{heading.text}</Text>;
      case 'linenPair': {
        // Linen: two light serif lines, the second in their colour.
        const l = linenColours(accent, sheet);
        return (
          <Text style={[mini.linenTitle, { color: l.ink }]} numberOfLines={2}>
            {`${heading.lead ?? ''}\n`}<Text style={{ color: l.title }}>{heading.text}</Text>
          </Text>
        );
      }
      case 'brandLabel':
        // Brand board: small spaced capitals in their colour.
        return <Text style={[mini.brandLabel, { color: brandBoardColours(sheet, null, accent).label }]} numberOfLines={1}>{heading.text}</Text>;
      case 'parlourCaps':
        // Parlour: tall light capitals on the left.
        return <Text style={[mini.parlourCaps, { color: parlourColours(accent, sheet).title }]} numberOfLines={1}>{heading.text}</Text>;
      case 'pinstripePair': {
        // Pinstripe: thin serif capitals, the script beside them, never crossing.
        const pin = pinstripeColours(accent, sheet);
        return (
          <View style={mini.pinstripePair}>
            <Text style={[mini.pinstripeCaps, { color: pin.ink }]} numberOfLines={1}>{heading.lead}</Text>
            <Text style={withScriptRoom([mini.pinstripeScript, { color: pin.script }])} numberOfLines={1}>{heading.text}</Text>
          </View>
        );
      }
      case 'zebraScript':
        // Zebra: a script, centred.
        return <Text style={withScriptRoom([mini.zebraTitle, { color: ink }])} numberOfLines={1}>{heading.text}</Text>;
      case 'afterDarkPair': {
        // After Dark: a serif word beside a glowing script one.
        const dark = afterDarkColours(accent, sheet);
        return (
          <View style={mini.afterDarkTitle}>
            <Text style={[mini.afterDarkSerif, { color: ink }]} numberOfLines={1}>{(heading.lead ?? '').toUpperCase()}</Text>
            <Text style={withScriptRoomOnLine([mini.afterDarkScript, { color: dark.script, textShadowColor: dark.glow }])} numberOfLines={1}>{heading.text}</Text>
          </View>
        );
      }
      case 'plushPair':
        // Plush: light spaced capitals, the last word in their colour.
        return (
          <Text style={[mini.plushTitle, { color: ink }]} numberOfLines={1}>
            {`${(heading.lead ?? '').toUpperCase()} `}
            <Text style={{ color: plushColours(accent, sheet).text }}>{heading.text.toUpperCase()}</Text>
          </Text>
        );
      case 'reelPair':
        // Reel: a big script word in their colour over heavy capitals.
        return (
          <View style={mini.reelTitle}>
            <Text style={withScriptRoom([mini.reelTitleScript, { color: reelColours(accent, sheet).script }])}>{heading.lead}</Text>
            <Text style={[mini.reelTitleCaps, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'glazeTitle':
        // Glaze: light geometric type on the left.
        return <Text style={[mini.glazeTitle, { color: glazeColours(accent, sheet).ink }]} numberOfLines={1}>{heading.text}</Text>;
      case 'maisonSerif':
        // Maison: a light Garamond title on the left.
        return <Text style={[mini.maisonTitle, { color: ink }]} numberOfLines={1}>{heading.text}</Text>;
      case 'blushCaps': {
        // Blush: heavy capitals in their colour with a white glow.
        const blush = blushColours(accent, sheet);
        return <Text style={[mini.blushTitle, { color: blush.title, textShadowColor: blush.glow }]} numberOfLines={1}>{heading.text}</Text>;
      }
      case 'bulletinLower':
        // Bulletin: heavy, tight lowercase on the left.
        return <Text style={[mini.bulletinTitle, { color: ink }]} numberOfLines={1}>{heading.text}</Text>;
      case 'cocoaGlow':
        // Cocoa: a big script glowing in the accent.
        return <Text style={withScriptRoom([mini.cocoaTitle, { color: '#FFF6EC', textShadowColor: accent, textShadowRadius: 5, textShadowOffset: { width: 0, height: 0 } }])} numberOfLines={1}>{heading.text}</Text>;
      case 'mosaicCaps':
        // Mosaic: thin capitals, centred, the one word spaced right out.
        return <Text style={[mini.mosaicTitle, { color: ink }]} numberOfLines={1}>{heading.text}</Text>;
      case 'signpostPair':
        // Signpost: a heavy spaced word over big thin capitals, centred.
        return (
          <View style={{ alignItems: 'center' }}>
            {heading.lead ? <Text style={[mini.signpostLead, { color: ink }]}>{heading.lead}</Text> : null}
            <Text style={[mini.signpostBig, { color: ink }]} numberOfLines={1}>{heading.text}</Text>
          </View>
        );
      case 'blurCaps':
        // Blur: small, widely spaced heavy capitals in the accent.
        return <Text style={[mini.blurTitle, { color: accentOnSheet(accent, sheet, 3) }]} numberOfLines={1}>{heading.text}</Text>;
      case 'arcCaps':
        // Arc: condensed capitals, centred.
        return <Text style={[mini.arcTitle, { color: ink }]} numberOfLines={1}>{heading.text}</Text>;
      case 'bentoCaps':
        // Bento: big condensed capitals in the accent.
        return <Text style={[mini.bentoTitle, { color: accentOnSheet(accent, sheet, 3) }]} numberOfLines={1}>{heading.text}</Text>;
      case 'hazePair':
        // Haze: a hairline with a drop, a small light word over thin capitals.
        return (
          <View style={{ alignItems: 'center' }}>
            <View style={[mini.hazeTee, { borderTopColor: withAlpha(ink, 0.35) }]}><View style={[mini.hazeDrop, { backgroundColor: withAlpha(ink, 0.35) }]} /></View>
            <Text style={[mini.hazeSmall, { color: withAlpha(ink, 0.7) }]}>{heading.lead}</Text>
            <Text style={[mini.hazeBig, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'glamCaps':
        // Glam: the services' band of the accent across the card.
        return (
          <View style={[mini.glamBand, { backgroundColor: accent }]}>
            <Text style={[mini.glamBandText, { color: isDarkColor(accent) ? '#FFFFFF' : '#141214' }]} numberOfLines={1}>{heading.text}</Text>
          </View>
        );
      case 'statementPair':
        // Statement: a heavy capital word with a big script word over its foot.
        return (
          <View style={mini.statementTitle}>
            <Text style={[mini.statementTitleCaps, { color: ink }]}>{heading.text}</Text>
            <Text style={withScriptRoom([mini.statementTitleScript, { color: ink }])}>{heading.lead}</Text>
          </View>
        );
      case 'crossCaps':
        // Crossover: heavy caps with a script word in the accent written through them.
        return (
          <View style={mini.crossStack}>
            <Text style={[mini.collageTitle, { color: ink }]}>{heading.text}</Text>
            <Text style={withScriptRoom([mini.crossScript, { color: accent }])}>{heading.lead}</Text>
          </View>
        );
      case 'billboardCaps':
        // Billboard: heavy capitals, centred.
        return <Text style={[mini.billboardTitle, { color: billboardColours(accent, sheet).ink }]} numberOfLines={1}>{heading.text}</Text>;
      case 'heavyCaps':
        // Collage: heavy wide caps, centred.
        return <Text style={[mini.collageTitle, { color: ink }]}>{heading.text}</Text>;
      case 'scriptLabel':
        // Established: a formal script word over tiny spaced caps.
        return (
          <View style={mini.estStack}>
            <Text style={withScriptRoom([mini.estScript, { color: ink }])}>{heading.lead}</Text>
            <Text style={[mini.estLabel, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'artistCaps':
        // Artist: a glowing script lead-in, then thin spaced caps.
        return (
          <View style={mini.artistRow}>
            <Text style={withScriptRoom([mini.artistLead, { color: accent }])}>{heading.lead}</Text>
            <Text style={[mini.artistCaps, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'neonScript':
        return <Text style={withScriptRoom([mini.neonScript, { color: isDarkColor(sheet) ? blend(accent, '#FFFFFF', 0.35) : blend(accent, '#000000', 0.25) }])}>{heading.text}</Text>;
      case 'captionCaps':
        return (
          <View style={mini.captionRow}>
            <Text style={[mini.captionCaps, { color: withAlpha(ink, 0.6) }]}>{heading.text}</Text>
            <View style={[mini.captionRule, { backgroundColor: line }]} />
          </View>
        );
      case 'pourSerif':
        return <Text style={[mini.pourSerif, { color: ink }]}>{heading.text}</Text>;
      case 'pillMark':
        return (
          <View style={mini.pillMarkRow}>
            <View style={[mini.pillMark, { backgroundColor: capsuleTones(accent, sheet, cardColour)[0] }]} />
            <Text style={[mini.pillMarkTitle, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'shopSerif':
        return <Text style={[mini.shopSerif, { color: ink }]}>{heading.text}</Text>;
      case 'newsRule':
        return (
          <View style={[mini.newsRule, { borderColor: ink }]}>
            <Text style={[mini.newsTitle, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'chunkyCaps':
        return (
          <Text style={[mini.chunkyCaps, { color: ink }]}>
            <Text style={withScriptRoom([mini.chunkyScript, { color: accent }])}>{heading.lead} </Text>
            {heading.text}
          </Text>
        );
      case 'loungeCaps':
        return <Text style={[mini.loungeCaps, { color: ink }]}>{heading.text}</Text>;
      case 'softCaps':
        return <Text style={[mini.softCaps, { color: ink }]}>{heading.text}</Text>;
      case 'hushRule':
        return (
          <View style={mini.hushRow}>
            <View style={[mini.hushLine, { backgroundColor: line }]} />
            <Text style={[mini.hushCaps, { color: withAlpha(ink, 0.7) }]}>{heading.text}</Text>
            <View style={[mini.hushLine, { backgroundColor: line }]} />
          </View>
        );
      case 'stripeCaps':
        return <Text style={[mini.stripeCaps, { color: ink }]}>{heading.text}</Text>;
      case 'bowSerif':
        return (
          <View style={mini.stack}>
            <BowGlyph width={14} accent={accent} />
            <Text style={[mini.bowTitle, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'twoToneCaps':
        return (
          <View style={{ alignSelf: 'flex-start' }}>
            <Text style={[mini.twoTone, { color: ink }]}>{(heading.lead ?? '').toUpperCase()}</Text>
            <Text style={[mini.twoTone, { color: isDarkColor(sheet) ? blend(accent, '#FFFFFF', 0.5) : accent }]}>{heading.text.toUpperCase()}</Text>
          </View>
        );
      case 'enjoyStack':
        return (
          <View style={mini.stack}>
            <Text style={[mini.enjoyLead, { color: ink }]}>{(heading.lead ?? '').toUpperCase()}</Text>
            <Text style={[mini.enjoyTitle, { color: accent }]}>{heading.text.toUpperCase()}</Text>
          </View>
        );
      case 'slantCaps':
        return (
          <View style={mini.stack}>
            <Text style={[mini.enjoyLead, { color: slantOverInk(ink, sheet) }]}>{(heading.lead ?? '').toUpperCase()}</Text>
            <Text style={[mini.slantTitle, { color: ink }]}>{heading.text.toUpperCase()}</Text>
          </View>
        );
      case 'chapter':
        return (
          <View style={mini.stack}>
            <Text style={[mini.chapterNumber, { color: withAlpha(ink, 0.7) }]}>{heading.lead}</Text>
            <Text style={[mini.chapterTitle, { color: ink }]}>{heading.text}</Text>
          </View>
        );
      case 'custom': {
        // The styles built from Custom's parts: the heading in their own font,
        // drawn the way their style draws it.
        const c = style.custom;
        if (!c) return <Text style={[mini.plain, { color: ink }]}>{heading.text}</Text>;
        const font = { fontFamily: c.headingFont, color: ink };
        switch (c.headingStyle) {
          case 'script':
            return (
              <View style={mini.stack}>
                <Text style={withScriptRoom([mini.script, { fontFamily: c.scriptFont ?? 'PinyonScript_400Regular', color: accent }])}>{heading.lead}</Text>
                <Text style={[mini.customCaps, font]}>{heading.text.toUpperCase()}</Text>
              </View>
            );
          case 'caps':
            return <Text style={[mini.customCaps, font]}>{heading.text.toUpperCase()}</Text>;
          case 'silver':
            // Silver Caps (Sky Badge's titles): engraved caps in silver chrome.
            return <ChromeText text={heading.text.toUpperCase()} fontFamily="Cinzel-Bold" fontSize={12} advance={0.78} metal="silver" outline="#1B1E22" depth={1} />;
          case 'numbered':
            return (
              <View style={mini.customRow}>
                <Text style={[mini.customNumber, { color: accent }]}>01</Text>
                <Text style={[mini.customTitle, font]}>{heading.text}</Text>
              </View>
            );
          case 'underlined':
            return (
              <View>
                <Text style={[mini.customTitle, font]}>{heading.text}</Text>
                <View style={[mini.customBar, { backgroundColor: accent }]} />
              </View>
            );
          default:
            return <Text style={[mini.customTitle, font]}>{heading.text}</Text>;
        }
      }
      default:
        return <Text style={[mini.plain, { color: ink }]}>{heading.text}</Text>;
    }
  })();

  const card = (key: number) => {
    const base = [mini.card];
    switch (style.cards) {
      case 'thickRule':
        // Raw: straight on the page over a thick ink rule.
        return <View key={key} style={[mini.card, mini.cardNone, mini.thickRuleCard, { borderTopColor: ink }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'none':
      case 'rail':
      case 'window':
        return <View key={key} style={[mini.card, mini.cardNone, { borderBottomColor: line }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'flat':
        return <View key={key} style={[mini.card, { backgroundColor: '#FFFFFF', borderRadius: 2 }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'velvetTab':
        // Velvet: a rounded outline.
        return <View key={key} style={[mini.card, { borderWidth: 1, borderColor: withAlpha(ink, 0.6), borderRadius: 8, backgroundColor: 'transparent' }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'outline':
        return <View key={key} style={[mini.card, { borderWidth: 1, borderColor: withAlpha(accent, 0.6), borderRadius: 0 }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'paper':
        return <View key={key} style={[mini.card, mini.paper]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'open':
      case 'ruled':
        return <View key={key} style={[mini.card, mini.cardNone, { borderBottomColor: line }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'offset':
      case 'chunky':
        return (
          <View
            key={key}
            style={[
              mini.card,
              mini.hard,
              { borderWidth: style.cards === 'chunky' ? 1.5 : 1, shadowColor: style.cards === 'chunky' ? accent : blend(accent, '#FFFFFF', 0.5) },
            ]}
          >
            <View style={[mini.bar, { backgroundColor: line }]} />
          </View>
        );
      case 'block':
        return <View key={key} style={[mini.card, mini.blockCard]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'topRule':
        return <View key={key} style={[mini.card, mini.topRuleCard]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'label':
        return <View key={key} style={[mini.card, mini.labelCard]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'sheer':
        return <View key={key} style={[mini.card, mini.sheerCard, { borderColor: withAlpha(ink, 0.42) }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'oval':
        // Artist: the content inside one tall ring of fine white line, no glass.
        return <View key={key} style={[mini.card, mini.sheerCard, mini.archCard, { borderColor: ink, backgroundColor: 'transparent' }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'raised':
        return <View key={key} style={[mini.card, mini.raisedCard]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'clipped':
        return <View key={key} style={[mini.card, mini.paper, mini.clippedCard]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'product':
        return <View key={key} style={[mini.card, mini.productCard]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'tabbed':
        return (
          <View key={key}>
            <View style={[mini.studioTab, { backgroundColor: cardColour }]} />
            <View style={[mini.card, { backgroundColor: cardColour, borderRadius: 0 }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>
          </View>
        );
      case 'pages':
        return <View key={key} style={[mini.card, mini.pagesCard]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'outlineRound':
        return <View key={key} style={[mini.card, mini.roundCard, { backgroundColor: cardColour, borderWidth: 1, borderColor: isDarkColor(cardColour) ? '#F2EDEA' : '#1F1A1C' }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'stripes': {
        const stripe = stripeColours(accent);
        return (
          <View key={key} style={[mini.stripeBand, { backgroundColor: key % 2 === 0 ? stripe.soft : 'transparent', borderColor: key % 2 === 0 ? stripe.line : 'transparent' }]}>
            {style.openStrips ? (
              // Riviera: the content straight on its strip.
              <View style={[mini.bar, { backgroundColor: line }]} />
            ) : (
              <View style={[mini.card, mini.stripeBox, { backgroundColor: cardColour, borderColor: stripe.line }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>
            )}
          </View>
        );
      }
      case 'grouped':
        return <View key={key} style={[mini.card, mini.groupedCard, { backgroundColor: cardColour }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'lit':
        return <View key={key} style={[mini.card, { backgroundColor: cardColour, borderRadius: 7, borderWidth: 1, borderColor: accent }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'print':
        // Moodboard: the services are hairline rows on the page.
        return <View key={key} style={[mini.card, mini.cardNone, { borderBottomColor: line }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'cocoa':
        // Cocoa: every section on the deep cocoa band.
        return <View key={key} style={[mini.card, mini.tornBand, { backgroundColor: '#3E2B23' }]}><View style={[mini.bar, { backgroundColor: withAlpha('#F7EADF', 0.3) }]} /></View>;
      case 'torn': {
        // Torn Paper: bands in black and a tint of the accent, a jagged top on each.
        const band = key % 2 ? blend(accent, sheet, 0.5) : '#141012';
        return <View key={key} style={[mini.card, mini.tornBand, { backgroundColor: band }]}><View style={[mini.bar, { backgroundColor: withAlpha(isDarkColor(band) ? '#FFFFFF' : '#1F1A1C', 0.3) }]} /></View>;
      }
      case 'pour': {
        // Latte: each a band a shade deeper than the last, its rounded top over the one above.
        const band = latteShade(accent, sheet, 0.4 + key * 0.3);
        return <View key={key} style={[mini.card, mini.pourBand, { backgroundColor: band }]}><View style={[mini.bar, { backgroundColor: withAlpha(latteInk(band).text, 0.3) }]} /></View>;
      }
      case 'capsule':
        // Capsule: each service a full pill, taking turns in the accent's tint and their card colour.
        return <View key={key} style={[mini.card, mini.capsuleCard, { backgroundColor: capsuleTones(accent, sheet, cardColour)[key % 2] }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'gridBox':
        return <View key={key} style={[mini.card, mini.gridCard, { backgroundColor: cardColour, borderColor: withAlpha(ink, 0.3) }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'soft':
      case 'bow':
        return <View key={key} style={[mini.card, mini.roundCard, { backgroundColor: cardColour }]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
      case 'gloss':
        return (
          <View key={key} style={[mini.card, { backgroundColor: blend(accent, '#FFFFFF', 0.82), borderRadius: 10, borderWidth: 1, borderColor: withAlpha(accent, 0.35) }]}>
            <View style={mini.shine} />
            <View style={[mini.bar, { backgroundColor: withAlpha(ink, 0.25) }]} />
          </View>
        );
      default:
        return <View key={key} style={[...base, mini.frosted]}><View style={[mini.bar, { backgroundColor: line }]} /></View>;
    }
  };

  // A service card with the style's service layout inside it.
  const serviceCard = (key: number) => {
    const el = card(key);
    if (!serviceInside || !React.isValidElement<{ style?: unknown; children?: React.ReactNode }>(el)) return el;
    return React.cloneElement(el, {
      style: [el.props.style, mini.layoutCard, (style.serviceLayout === 'tiles' || style.serviceLayout === 'archTiles' || style.serviceLayout === 'afterDarkArches') && mini.tileCard],
      children: serviceInside,
    });
  };
  const pinnedInk = withAlpha(isDarkColor(cardColour) ? '#FFFFFF' : '#26201E', 0.25);

  return (
    <View style={[mini.root, { backgroundColor: pageColour }]}>
      {/* As on the profile: their background photo fills the page behind the
          hero and down the sides of the inset sheet. */}
      {backgroundImage ? (
        <>
          <Image source={{ uri: backgroundImage }} style={[StyleSheet.absoluteFill, mini.backgroundPhoto]} resizeMode="cover" fadeDuration={0} />
          <LinearGradient
            colors={['rgba(0,0,0,0.38)', 'rgba(0,0,0,0.18)', 'transparent']}
            locations={[0, 0.35, 0.62]}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : veilPage ? (
        <LinearGradient colors={heroColours} style={StyleSheet.absoluteFill} />
      ) : null}
      {veilPage ? <VeilBackdrop /> : null}
      {/* Typeset and Serenade: no content area, the background colour fills the page. */}
      {style.hazePage ? (
        <HazeBackdrop uri={null} colour={pageColour} accent={accent} />
      ) : style.barePage ? <View style={[StyleSheet.absoluteFill, { backgroundColor: pageColour }]} /> : null}
      <LinearGradient colors={veilPage || backgroundImage || style.barePage ? ['transparent', 'transparent'] : heroColours} style={[mini.hero, style.barePage && mini.nameLineHero]}>
        {style.hero === 'rawGrid' ? (
          // Raw: the name massive in heavy caps, a ruled row, a photo.
          <View style={mini.rawHero}>
            <Text style={[mini.rawName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }]} numberOfLines={2}>NAME{'\n'}HERE</Text>
            <View style={[mini.rawPhoto, { backgroundColor: photoFill, borderColor: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }]} />
          </View>
        ) : style.hero === 'lookGrid' ? (
          // Lookbook: four photos, the name on a plate in the middle.
          <View style={mini.lookHero}>
            {[0.35, 0.5, 0.6, 0.45].map(amount => (
              <View key={amount} style={[mini.lookCell, { backgroundColor: blend(accent, '#FFFFFF', amount) }]} />
            ))}
            <View style={mini.lookPlateWrap}>
              <View style={[mini.lookPlate, { backgroundColor: sheet }]}>
                <Text style={[mini.lookName, { color: ink }]}>N A M E</Text>
              </View>
            </View>
          </View>
        ) : style.hero === 'backdropTop' ? (
          // Backdrop: one photo melting into the page, the name under it in tall serif capitals.
          <View style={[mini.backdropHero, { backgroundColor: sheet }]}>
            <View style={[mini.backdropPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
            <Text style={[mini.backdropName, { color: ink }]}>NAME</Text>
          </View>
        ) : style.hero === 'letterhead' ? (
          // Letterhead: a small monogram beside the name in serif capitals.
          <View style={mini.letterHero}>
            <View style={[mini.monogramMark, mini.letterMark]}>
              <Text style={[mini.monogramCapital, { color: ink }]}>N</Text>
              <Text style={withScriptRoom([mini.monogramScript, { color: ink }])}>H</Text>
            </View>
            <Text style={[mini.letterName, { color: ink }]} numberOfLines={2}>{'NAME\nHERE'}</Text>
          </View>
        ) : style.hero === 'monogramBackdrop' ? (
          // Monogram Rows: a photo melting into the page, the monogram where it fades.
          <View style={[mini.backdropHero, { backgroundColor: sheet }]}>
            <View style={[mini.backdropPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
            <View style={[mini.monogramMark, mini.monogramOverPhoto]}>
              <Text style={[mini.monogramCapital, { color: ink }]}>N</Text>
              <Text style={withScriptRoom([mini.monogramScript, { color: ink }])}>H</Text>
            </View>
          </View>
        ) : style.hero === 'spotlightTop' ? (
          // Spotlight: a lit photo on the right fading into satin, the name in script over serif caps.
          <View style={[mini.spotHero, { backgroundColor: sheet }]}>
            <View style={[mini.spotPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.45) }]} />
            <View style={mini.spotName}>
              <Text style={withScriptRoom([mini.spotScript, { color: ink }])}>Name</Text>
              <Text style={[mini.spotCaps, { color: ink }]}>NAME</Text>
            </View>
          </View>
        ) : style.hero === 'headlineTop' ? (
          // Custom's Headline top: the last word huge in condensed caps, a script in the accent across it, squares along the foot.
          <View style={mini.headlineHero}>
            <Text style={[mini.headlineCaps, { color: ink }]} numberOfLines={1}>NAME.</Text>
            <Text style={withScriptRoom([mini.headlineScript, { color: accent }])} numberOfLines={1}>Your</Text>
            <View style={mini.headlinePhotos}>
              {[0, 1, 2, 3].map(i => (
                <View key={i} style={[mini.headlinePhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.35 + i * 0.1) }]} />
              ))}
            </View>
          </View>
        ) : style.hero === 'tonalTop' ? (
          // Tonal: the name on its own soft card, dots, then the photo card with its pill.
          <View style={mini.tonalHero}>
            <View style={[mini.tonalWordCard, { backgroundColor: tonalColours(accent, sheet).card }]}>
              <Text style={[mini.tonalName, { color: tonalColours(accent, sheet).ink }]} numberOfLines={1}>name</Text>
            </View>
            <View style={[mini.tonalPhotoCard, { backgroundColor: tonalColours(accent, sheet).card }]}>
              <View style={[mini.tonalHeroPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.4) }]} />
              <View style={[mini.tonalPill, mini.tonalHeroPill, { borderColor: tonalColours(accent, sheet).ink }]} />
            </View>
          </View>
        ) : style.hero === 'afterglowTop' ? (
          // Afterglow: the chunky name, the handwriting glowing across its foot.
          <View style={mini.afterglowHero}>
            <Text style={[mini.afterglowName, { color: afterglowColours(accent, sheet).heavy }]} numberOfLines={1}>name</Text>
            <Text style={withScriptRoom([mini.afterglowBy, { color: afterglowColours(accent, sheet).script, textShadowColor: afterglowColours(accent, sheet).glow }])} numberOfLines={1}>by you</Text>
          </View>
        ) : style.hero === 'zineTop' ? (
          // Zine: a halftone corner, WELCOME TO in white, the name in their colour.
          <View style={mini.zineHero}>
            <View style={[mini.zineDot, { backgroundColor: zineColours(accent, sheet).second }]} />
            <Text style={[mini.zineWelcome, { color: zineColours(accent, sheet).heavy }]} numberOfLines={1}>WELCOME TO</Text>
            <Text style={[mini.zineName, { color: zineColours(accent, sheet).accent }]} numberOfLines={1}>NAME</Text>
          </View>
        ) : style.hero === 'salonTop' ? (
          // Salon: the photo in the reference's nude to brown, the name in a tilted script over it.
          <View style={[mini.salonHero, { backgroundColor: salonColours(accent, sheet).photo[1] }]}>
            <Text style={withScriptRoom([mini.salonName])} numberOfLines={1}>Name</Text>
          </View>
        ) : style.hero === 'teahouseTop' ? (
          // Teahouse: the name in their colour over a wide photo, a row of tiles, the strip of five colours.
          <View style={mini.teahouseHero}>
            <View style={[mini.teahouseWide, { backgroundColor: teahouseColours(accent, sheet).panel }]}>
              <Text style={[mini.teahouseName, { color: teahouseColours(accent, sheet).pink }]} numberOfLines={1}>name</Text>
            </View>
            <View style={mini.teahouseTiles}>
              {[teahouseColours(accent, sheet).pink, teahouseColours(accent, sheet).panel, teahouseColours(accent, sheet).mint, teahouseColours(accent, sheet).dusty].map((colour, index) => (
                <View key={`tile-${index}`} style={[mini.teahouseTile, { backgroundColor: colour }]} />
              ))}
            </View>
            <View style={mini.teahouseSwatches}>
              {teahouseColours(accent, sheet).swatches.map((colour, index) => (
                <View key={`swatch-${index}`} style={[mini.teahouseSwatch, { backgroundColor: colour }]} />
              ))}
            </View>
          </View>
        ) : style.hero === 'linenTop' ? (
          // Linen: centred, their logo, the name in light serif small capitals, its second half in their colour, a glossy pill.
          <View style={mini.linenHero}>
            <View style={[mini.linenLogo, { borderColor: linenColours(accent, sheet).title }]} />
            <Text style={[mini.linenName, { color: linenColours(accent, sheet).ink }]} numberOfLines={1}>
              {'Na'}<Text style={{ color: linenColours(accent, sheet).title }}>{'me'}</Text>
            </Text>
            <View style={[mini.linenPill, { backgroundColor: linenColours(accent, sheet).button[1] }]} />
          </View>
        ) : style.hero === 'brandBoardTop' ? (
          // Brand board: a rounded photo tile with the name over it, then the five colours.
          <View style={mini.brandHero}>
            <View style={[mini.brandPhoto, { backgroundColor: brandBoardColours(sheet, null, accent).accent.hex }]}>
              <Text style={[mini.brandName, { color: brandBoardColours(sheet, null, accent).accent.ink }]} numberOfLines={1}>name</Text>
            </View>
            <View style={mini.brandSwatches}>
              {brandBoardColours(sheet, null, accent).five.map((swatch, index) => (
                <View key={`${index}-${swatch.hex}`} style={[mini.brandSwatch, { backgroundColor: swatch.hex }]} />
              ))}
            </View>
          </View>
        ) : style.hero === 'parlourTop' ? (
          // Parlour: the panel's head: a round photo, the name in tall light capitals, a flat Book now.
          <View style={[mini.parlourHero, { borderColor: parlourColours(accent, sheet).edge, backgroundColor: parlourColours(accent, sheet).panelFill }]}>
            <View style={[mini.parlourPhoto, { backgroundColor: parlourColours(accent, sheet).edge }]} />
            <Text style={[mini.parlourName, { color: parlourColours(accent, sheet).title }]} numberOfLines={1}>NAME</Text>
            <View style={[mini.parlourBook, { backgroundColor: parlourColours(accent, sheet).button }]} />
          </View>
        ) : style.hero === 'pinstripeTop' ? (
          // Pinstripe: thin serif capitals beside a signature script, on a washed photo.
          <View style={[mini.pinstripeHero, { backgroundColor: withAlpha(pinstripeColours(accent, sheet).ink, 0.1) }]}>
            <Text style={[mini.pinstripeName, { color: pinstripeColours(accent, sheet).ink }]} numberOfLines={1}>NAME BY</Text>
            <Text style={withScriptRoom([mini.pinstripeBy, { color: pinstripeColours(accent, sheet).script }])} numberOfLines={1}>You</Text>
          </View>
        ) : style.hero === 'billboardTop' ? (
          // Billboard: the name in wide ink capitals between two grey strips, a line under it, a figure on the right.
          <View style={mini.billboardHero}>
            <View style={[mini.billboardStrip, { backgroundColor: billboardColours(accent, sheet).band }]} />
            <View style={[mini.billboardStage, { backgroundColor: billboardColours(accent, sheet).field }]}>
              <View style={mini.billboardWords}>
                <Text style={[mini.billboardName, { color: billboardColours(accent, sheet).ink }]} numberOfLines={1}>NAME</Text>
                <View style={[mini.billboardLine, { backgroundColor: billboardColours(accent, sheet).ink }]} />
              </View>
              <View style={[mini.billboardFigure, { backgroundColor: billboardColours(accent, sheet).slot }]} />
            </View>
            <View style={[mini.billboardStrip, { backgroundColor: billboardColours(accent, sheet).band }]} />
          </View>
        ) : style.hero === 'zebraTop' ? (
          // Zebra: a paper card on zebra print, the first word heavy, the rest in a script.
          <View style={[mini.zebraHero, { backgroundColor: zebraColours(accent, sheet).zebraGround }]}>
            <ZebraStripes colour={zebraColours(accent, sheet).stripe} />
            <View style={[mini.zebraCard, { backgroundColor: zebraColours(accent, sheet).card }]}>
              <Text style={[mini.zebraHeavy, { color: zebraColours(accent, sheet).ink }]} numberOfLines={1}>NAME</Text>
              <Text style={withScriptRoom([mini.zebraScript, { color: zebraColours(accent, sheet).ink }])} numberOfLines={1}>by you</Text>
            </View>
          </View>
        ) : style.hero === 'afterDarkTop' ? (
          // After Dark: a dark photo fading into the page, serif capitals over a glowing script.
          <View style={[mini.afterDarkHero, { backgroundColor: withAlpha(ink, 0.14) }]}>
            <Text style={[mini.afterDarkLead, { color: ink }]} numberOfLines={1}>BY</Text>
            <Text style={withScriptRoom([mini.afterDarkName, { color: afterDarkColours(accent, sheet).script, textShadowColor: afterDarkColours(accent, sheet).glow }])} numberOfLines={1}>Name</Text>
          </View>
        ) : style.hero === 'plushTop' ? (
          // Plush: the whole name in thin, widely spaced capitals in their colour.
          <View style={mini.plushHero}>
            <Text style={[mini.plushName, { color: plushColours(accent, sheet).text }]} numberOfLines={1}>YOUR NAME</Text>
          </View>
        ) : style.hero === 'reelTop' ? (
          // Reel: the first word in script with heavy caps under it, a strip of film down the right edge.
          <View style={mini.reelHero}>
            <View style={mini.reelWords}>
              <Text style={withScriptRoom([mini.reelScript, { color: reelColours(accent, sheet).script }])} numberOfLines={1}>Name</Text>
              <Text style={[mini.reelCaps, { color: ink }]} numberOfLines={1}>BY YOU</Text>
            </View>
            <View style={[mini.reelFilm, { backgroundColor: reelColours(accent, sheet).film }]}>
              <View style={[mini.reelFrame, { backgroundColor: blend(accent, '#FFFFFF', 0.55) }]} />
              <View style={[mini.reelFrame, { backgroundColor: blend(accent, '#FFFFFF', 0.4) }]} />
            </View>
          </View>
        ) : style.hero === 'glazeTop' ? (
          // Glaze: the name huge and soft, an arch of their photo standing in front of it, a dark pill.
          <View style={mini.glazeHero}>
            <Text style={[mini.glazeName, { color: glazeColours(accent, sheet).wordFoot }]} numberOfLines={1}>name</Text>
            <View style={[mini.glazeArch, { backgroundColor: blend(accent, '#FFFFFF', 0.45) }]} />
            <View style={[mini.glazeBook, { backgroundColor: glazeColours(accent, sheet).strong }]} />
          </View>
        ) : style.hero === 'maisonTop' ? (
          // Maison: the photo with the name and a white square Book now, a band of the accent.
          <View style={mini.signpostHero}>
            <View style={[mini.signpostPhoto, { backgroundColor: blend(accent, '#2A2420', 0.55) }]}>
              <Text style={mini.maisonName} numberOfLines={1}>NAME</Text>
              <View style={mini.maisonBookNow} />
            </View>
            <View style={[mini.maisonBand, { backgroundColor: maisonColours(accent, sheet).button }]} />
          </View>
        ) : style.hero === 'blushSlides' ? (
          // Blush: a soft block of their colour, WELCOME big in white, dots.
          <View style={[mini.blushHero, { backgroundColor: blushColours(accent, sheet).block }]}>
            <Text style={mini.blushMark} numberOfLines={1}>NAME</Text>
            <Text style={mini.blushWelcome} numberOfLines={1}>WELCOME</Text>
            <View style={mini.blushDots}>
              {[0, 1, 2].map(i => <View key={i} style={[mini.blushDot, i > 0 && { opacity: 0.45 }]} />)}
            </View>
          </View>
        ) : style.hero === 'bulletinTop' ? (
          // Bulletin: the name in heavy lowercase, a photo beside a round one.
          <View style={mini.bulletinHero}>
            <Text style={[mini.bulletinName, { color: ink }]} numberOfLines={2}>name{'\n'}here</Text>
            <View style={mini.bulletinStrip}>
              <View style={[mini.bulletinPhoto, { backgroundColor: blend(accent, '#2A2420', 0.45) }]} />
              <View style={[mini.bulletinRound, { backgroundColor: blend(accent, '#2A2420', 0.25) }]} />
            </View>
          </View>
        ) : style.hero === 'cocoaTorn' ? (
          // Cocoa: a photo, a cocoa pill over its foot, the name in wide capitals, a script line.
          <View style={mini.signpostHero}>
            <View style={[mini.cocoaPhoto, { backgroundColor: blend(accent, '#2A2420', 0.45) }]} />
            <View style={mini.cocoaPill} />
            <Text style={[mini.cocoaName, { color: ink }]} numberOfLines={1}>NAME</Text>
            <Text style={withScriptRoom([mini.cocoaAsk, { color: ink }])} numberOfLines={1}>First time?</Text>
          </View>
        ) : style.hero === 'mosaicAbout' ? (
          // Mosaic: photos tiled edge to edge, ABOUT big and thin in one square.
          <View style={mini.signpostHero}>
            <View style={mini.mosaicRow}>
              <View style={[mini.mosaicPhoto, { backgroundColor: blend(accent, '#2A2420', 0.45) }]} />
              <View style={[mini.mosaicPhoto, { backgroundColor: blend(accent, '#2A2420', 0.25) }]} />
            </View>
            <View style={mini.mosaicRow}>
              <View style={mini.mosaicSquare}>
                <Text style={[mini.mosaicAbout, { color: ink }]} numberOfLines={1}>ABOUT</Text>
                <View style={[mini.bar, { width: '80%', backgroundColor: withAlpha(ink, 0.35) }]} />
                <View style={[mini.bar, { width: '65%', marginTop: 2, backgroundColor: withAlpha(ink, 0.35) }]} />
              </View>
              <View style={[mini.mosaicPhoto, { backgroundColor: blend(accent, '#2A2420', 0.6) }]} />
            </View>
          </View>
        ) : style.hero === 'signpostTop' ? (
          // Signpost: a photo with the name in thin wide capitals, an area pill over its edge.
          <View style={mini.signpostHero}>
            <View style={[mini.signpostPhoto, { backgroundColor: blend(accent, '#2A2420', 0.55) }]}>
              <Text style={mini.signpostName} numberOfLines={1}>NAME</Text>
            </View>
            <View style={[mini.signpostBar, { backgroundColor: signpostColours(accent, sheet).bar }]} />
          </View>
        ) : style.hero === 'blurTop' ? (
          // Blur: the name huge and soft in the accent, sharp and small on top, a word circled.
          <View style={mini.blurHero}>
            <Text style={[mini.blurGhost, { color: withAlpha(accent, 0.55), textShadowColor: accent }]} numberOfLines={1}>NAME</Text>
            <Text style={[mini.blurCrisp, { color: ink }]} numberOfLines={1}>name</Text>
            <View style={mini.blurNav}>
              {[0, 1, 2].map(i => (
                <View key={i} style={[mini.bar, { width: 12, backgroundColor: ink }, i === 1 && { borderWidth: 1, borderColor: accent, backgroundColor: 'transparent', width: 16, height: 7, borderRadius: 4 }]} />
              ))}
            </View>
          </View>
        ) : style.hero === 'arcTop' ? (
          // Arc: the name huge in condensed capitals, a row of circles and squares.
          <View style={mini.arcHero}>
            <Text style={[mini.arcName, { color: ink }]} numberOfLines={1}>NAME</Text>
            <View style={mini.arcStrip}>
              {[true, false, false, true].map((round, i) => (
                <View key={i} style={[mini.arcCell, round && mini.arcRound, { backgroundColor: blend(accent, '#FFFFFF', 0.3 + i * 0.08) }]} />
              ))}
            </View>
          </View>
        ) : style.hero === 'bentoTop' ? (
          // Bento: a pill of links over a photo, the name in tall condensed capitals of the accent along its foot.
          <View style={mini.bentoTop}>
            <View style={[mini.bentoPill, { backgroundColor: withAlpha(ink, 0.1) }]}><View style={[mini.bentoPillBook, { backgroundColor: accent }]} /></View>
            <View style={[mini.bentoHero, { backgroundColor: blend(accent, '#2A2224', 0.7) }]}>
              <Text style={[mini.bentoName, { color: accentOnSheet(accent, '#2A2224', 3) }]} numberOfLines={1}>NAME</Text>
            </View>
          </View>
        ) : style.hero === 'hazeTop' ? (
          // Haze: the first word big in thin capitals, the rest small under it.
          <View style={mini.glamHero}>
            <Text style={[mini.hazeName, { color: ink }]} numberOfLines={1}>NAME</Text>
            <Text style={[mini.hazeSmall, { color: withAlpha(ink, 0.7) }]} numberOfLines={1}>here</Text>
          </View>
        ) : style.hero === 'glamTop' ? (
          // Glam: the name in Lobster in their colour, a glowing panel of the accent under it.
          <View style={mini.glamHero}>
            <Text style={withScriptRoom([mini.glamName, { color: glamLine(accent, sheet) }])} numberOfLines={1}>Name</Text>
            <View style={[mini.glamPanel, { backgroundColor: accent, shadowColor: accent }]} />
          </View>
        ) : style.hero === 'statementTop' ? (
          // Statement: the name very heavy on the left, its last word underlined with a full stop.
          <View style={mini.statementHero}>
            <Text style={[mini.statementName, { color: ink }]} numberOfLines={1}>YOUR</Text>
            <View style={mini.statementUnderRow}>
              <View style={{ borderBottomWidth: 2.5, borderBottomColor: ink }}>
                <Text style={[mini.statementName, { color: ink }]} numberOfLines={1}>NAME</Text>
              </View>
              <Text style={[mini.statementName, { color: ink }]}>.</Text>
            </View>
            <Text style={[mini.statementTag, { color: ink }]} numberOfLines={1}>LASHES & BROWS</Text>
          </View>
        ) : style.hero === 'crossoverTop' ? (
          // Crossover: the name in a big serif in the accent beside two overlapping circles.
          <View style={mini.crossHero}>
            <Text style={[mini.crossName, { color: accent }]} numberOfLines={2}>NA{'\n'}ME</Text>
            <View style={[mini.crossCircle, { backgroundColor: blend(accent, '#FFFFFF', 0.45), top: 6, right: 18 }]} />
            <View style={[mini.crossCircle, { backgroundColor: blend(accent, '#000000', 0.35), top: 34, right: 6 }]} />
          </View>
        ) : style.hero === 'nameLine' ? (
          // Typeset and Serenade: one small line with the logo and the name, then straight into the sections.
          <View style={mini.nameLine}>
            <View style={[mini.nameLineLogo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
            {style.key === 'serenade' ? (
              <Text style={withScriptRoom({ flex: 1, color: ink, fontFamily: 'GreatVibes_400Regular', fontSize: 22, lineHeight: 31 })} numberOfLines={1}>Name</Text>
            ) : (
              <Text style={[mini.typeName, { color: ink }]} numberOfLines={1}>NAME</Text>
            )}
          </View>
        ) : style.hero === 'mosaicTop' ? (
          // Collage: two small photos stacked beside two tall ones, the name thin and spaced over them.
          <View style={mini.mosaicHero}>
            <View style={mini.mosaicSide}>
              <View style={[mini.mosaicCell, { backgroundColor: blend(accent, '#000000', 0.45) }]} />
              <View style={[mini.mosaicCell, { backgroundColor: blend(accent, '#000000', 0.62) }]} />
            </View>
            <View style={[mini.mosaicCell, { backgroundColor: blend(accent, '#000000', 0.55) }]} />
            <View style={[mini.mosaicCell, { backgroundColor: blend(accent, '#000000', 0.38) }]} />
            <Text style={mini.mosaicName} numberOfLines={1}>N A M E</Text>
          </View>
        ) : style.hero === 'plannerCover' ? (
          // Planner: the name in script on the left, diary tabs down the right.
          <View style={mini.plannerHero}>
            <Text style={withScriptRoom([mini.plannerName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }])} numberOfLines={1}>Name</Text>
            <View style={mini.plannerTabs}>
              {[1, 0.6, 0.35].map(alpha => (
                <View key={alpha} style={[mini.plannerTab, { backgroundColor: withAlpha(accent, alpha) }]} />
              ))}
            </View>
          </View>
        ) : style.hero === 'flourishFrames' ? (
          // Flourish: the name in script over a swash, three fine frames.
          <View style={mini.monoHero}>
            <Text style={withScriptRoom([mini.flourishName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }])} numberOfLines={1}>Name</Text>
            <View style={mini.flourishFrames}>
              {[16, 22, 16].map((height, i) => (
                <View key={i} style={[mini.flourishFrame, { height, borderColor: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C', backgroundColor: photoFill }]} />
              ))}
            </View>
          </View>
        ) : style.hero === 'monogram' ? (
          // Monogram: a tall thin capital crossed by a script one.
          <View style={mini.monoHero}>
            <View style={mini.monogramMark}>
              <Text style={[mini.monogramCapital, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }]}>N</Text>
              <Text style={withScriptRoom([mini.monogramScript, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }])}>H</Text>
            </View>
            <Text style={[mini.monogramName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }]} numberOfLines={1}>N A M E</Text>
          </View>
        ) : style.hero === 'stickerTop' ? (
          // Torn Paper: the name as a chunky sticker in the accent.
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={[mini.stickerName, { color: accent, textShadowColor: isDarkColor(heroColours[0]) ? '#000000' : '#1F1A1C' }]} numberOfLines={1}>NAME</Text>
          </View>
        ) : style.hero === 'velvetCurtain' ? (
          // Velvet: the name in brushed metal, lowercase, over the curtain's folds.
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 8 }}>
            <ChromeText text="name" fontFamily="BodoniModa-Regular" fontSize={30} advance={0.5} stops={velvetNameStops(accent, isDarkColor(heroColours[0]))} depth={0} letterSpacing={-0.5} />
          </View>
        ) : style.hero === 'desktopWindow' ? (
          // Desktop: the name in silver bubble chrome inside a chrome window.
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 8 }}>
            <View style={[mini.osWindow, { backgroundColor: isDarkColor(heroColours[0]) ? '#14111C' : '#FFFFFF' }]}>
              <View style={mini.osBar}>
                {OS_BUBBLES.map(colour => <View key={colour} style={[mini.osBubble, { backgroundColor: colour }]} />)}
              </View>
              <ChromeText text="name" fontFamily="LilitaOne-Regular" fontSize={24} advance={0.5} metal="silver" outline={OS_INK} puff={1} depth={1} />
            </View>
          </View>
        ) : style.hero === 'objectTop' ? (
          // Object: the name enormous in condensed caps.
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 6 }}>
            <Text style={[mini.objectName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#111214' }]} numberOfLines={1} adjustsFontSizeToFit>NAME</Text>
          </View>
        ) : style.hero === 'dollTop' ? (
          // Chrome Doll: a spiky star beside the name in a script of pale chrome, rimmed in dark ink.
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View style={mini.dollStar}><SpikeStar size={18} colour={isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C'} /></View>
            <ChromeText text="Name" fontFamily="Parisienne-Regular" fontSize={34} advance={0.42} lineRatio={1.5} stops={dollStops(accent)} outline="#1C1E22" depth={1} />
          </View>
        ) : style.hero === 'chromeFrames' ? (
          // Chrome: two tilted polaroids with lit edges, the name glowing under them.
          (() => {
            const { tube, glow } = chromeGlow(accent, isDarkColor(heroColours[0]));
            return (
              <View style={{ flex: 1, paddingTop: 4 }}>
                <View style={mini.chromeFrames}>
                  {[-6, 5].map((tilt, i) => (
                    <View key={i} style={[mini.chromeFrame, i === 1 ? { marginLeft: -6, marginTop: 4 } : null, { borderColor: tube, transform: [{ rotate: `${tilt}deg` }] }, glowShadow(glow, 0.4)]}>
                      <View style={{ flex: 1, backgroundColor: photoFill }} />
                    </View>
                  ))}
                </View>
                <Text style={[mini.chromeName, { color: tube, textShadowColor: glow, textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } }]} numberOfLines={1}>NAME</Text>
              </View>
            );
          })()
        ) : style.hero === 'estStrip' ? (
          // Established: three photos on a dark band, the name huge and thin under it.
          <View style={{ flex: 1 }}>
            <View style={mini.estStrip}>
              {[16, 22, 16].map((height, i) => (
                <View key={i} style={[mini.estFrame, { height, backgroundColor: photoFill }]} />
              ))}
            </View>
            <Text style={[mini.estName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }]} numberOfLines={1}>name</Text>
          </View>
        ) : style.hero === 'artistSpotlight' ? (
          // Artist: on the veil, the name in caps with script across it.
          <View style={mini.coverHero}>
            <Text style={mini.artistName} numberOfLines={1}>NAME</Text>
            <Text style={withScriptRoom([mini.artistScript, { color: blend(accent, '#FFFFFF', 0.6) }])} numberOfLines={1}>script</Text>
          </View>
        ) : style.hero === 'magCover' ? (
          // Cover Story: a photo with the name as the masthead.
          <View style={[mini.coverHero, { backgroundColor: blend(accent, '#000000', 0.15) }]}>
            <Text style={mini.coverMast} numberOfLines={1}>NAME</Text>
            <View style={mini.coverIssue} />
            <Text style={mini.coverItalic}>the edit</Text>
          </View>
        ) : style.hero === 'orbitMark' ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 70, height: 70, borderRadius: 35, borderWidth: 1, borderColor: line, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderColor: ink, alignItems: 'center', justifyContent: 'center' }}>{logo}</View>
              <View style={{ position: 'absolute', top: 5, right: 3, width: 7, height: 7, borderRadius: 4, backgroundColor: accent }} />
            </View>
            <Text style={{ color: ink, fontFamily: 'PoiretOne_400Regular', fontSize: 13, marginTop: 5 }}>NAME</Text>
          </View>
        ) : style.hero === 'typeblockMark' ? (
          <View style={{ flex: 1, flexDirection: 'row', padding: 9, gap: 7 }}>
            <View style={{ width: 7, backgroundColor: accent }} />
            <View style={{ flex: 1, justifyContent: 'space-between' }}>
              <View style={{ alignSelf: 'flex-end' }}>{logo}</View>
              <View>
                <Text style={{ color: ink, fontFamily: 'BebasNeue_400Regular', fontSize: 27, lineHeight: 28 }}>YOUR{String.fromCharCode(10)}NAME</Text>
                <View style={{ height: 3, backgroundColor: accent, marginTop: 3 }} />
              </View>
            </View>
          </View>
        ) : style.hero === 'filmstripMark' ? (
          <View style={{ flex: 1, padding: 8, justifyContent: 'center' }}>
            <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: ink, paddingVertical: 4 }}>
              <Text style={{ color: ink, fontSize: 6, letterSpacing: 1, marginBottom: 3 }}>SELECTED WORK  01—02</Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <View style={{ flex: 1, height: 37, backgroundColor: photoFill }} />
                <View style={{ flex: 1, height: 37, backgroundColor: blend(accent, '#FFFFFF', 0.7) }} />
              </View>
            </View>
            <Text style={{ color: ink, fontFamily: 'TenorSans_400Regular', fontSize: 11, marginTop: 6 }}>{tr('shared.newc.yourName')}</Text>
          </View>
        ) : style.hero === 'posterCover' ? (
          // Poster: a pill, the name in two-tone caps, a taped print.
          <View style={mini.posterCoverHero}>
            <View style={[mini.posterCoverPill, { backgroundColor: blend(accent, '#FFFFFF', isDarkColor(heroColours[0]) ? 0.5 : 0) }]} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={[mini.posterCoverName, { color: isDarkColor(heroColours[0]) ? '#FFF4EE' : '#26201E' }]} numberOfLines={1}>NAME</Text>
                <Text style={[mini.posterCoverName, { color: blend(accent, '#FFFFFF', isDarkColor(heroColours[0]) ? 0.5 : 0) }]} numberOfLines={1}>HERE</Text>
              </View>
              <View style={[mini.polaroidPrint, { width: 30, transform: [{ rotate: '5deg' }] }]}>
                <View style={[mini.polaroidPrintPhoto, { backgroundColor: photoFill }]} />
                <View style={mini.tape} />
              </View>
            </View>
          </View>
        ) : style.hero === 'neonSign' ? (
          // Neon: the name lit up in script on a dark wall, a tube under it.
          <View style={[mini.neonWall, { backgroundColor: neonWallColour(heroColours[0] ?? '#1A1119') }]}>
            <Text style={withScriptRoom([mini.neonName, { color: neonColours(accent).tube, textShadowColor: neonColours(accent).glow }])}>{tr('shared.newc.name')}</Text>
            <View style={[mini.neonTube, { backgroundColor: neonColours(accent).tube }]} />
          </View>
        ) : style.hero === 'collage' ? (
          // Moodboard: tilted white prints, one round, the name thin and huge across their foot.
          <View style={mini.collageHero}>
            <View style={[mini.collagePrint, { left: 6, top: 6, width: 38, height: 46, transform: [{ rotate: '-4deg' }] }]}>
              <View style={[mini.collagePhoto, { backgroundColor: photoFill }]} />
            </View>
            <View style={[mini.collagePrint, { right: 8, top: 4, width: 34, height: 36, transform: [{ rotate: '3deg' }] }]}>
              <View style={[mini.collagePhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.7) }]} />
            </View>
            <View style={[mini.collageRound, { right: 12, top: 40 }]}>
              <View style={[mini.collageRoundPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.4) }]} />
            </View>
            <Text style={[mini.collageName, { color: isDarkColor(heroColours[0]) ? '#F7F1F3' : '#26201E' }]} numberOfLines={1}>name</Text>
          </View>
        ) : style.hero === 'pourTop' ? (
          // Latte: the palest band, a round photo, the name in a big italic serif.
          <View style={[mini.pourHero, { backgroundColor: latteShade(accent, sheet, 0) }]}>
            <View style={[mini.pourPhoto, { backgroundColor: latteShade(accent, sheet, 0.45) }]} />
            <Text style={[mini.pourName, { color: latteInk(latteShade(accent, sheet, 0)).text }]} numberOfLines={1}>name</Text>
          </View>
        ) : style.hero === 'tallCapsule' ? (
          // Capsule: their photo in a tall capsule; beside it the logo with the name to its right, and two pill chips.
          <View style={mini.capsuleHero}>
            <View style={[mini.capsulePhoto, { backgroundColor: capsuleTones(accent, sheet, cardColour)[0] }]} />
            <View style={mini.capsuleSide}>
              <View style={mini.capsuleNameRow}>
                {logo}
                <Text style={[mini.capsuleName, { color: isDarkColor(heroColours[0]) ? '#F7F1F3' : '#26201E' }]} numberOfLines={1}>name</Text>
              </View>
              <View style={mini.capsuleChips}>
                <View style={[mini.capsuleChip, { backgroundColor: capsuleTones(accent, sheet, cardColour)[0] }]} />
                <View style={[mini.capsuleChip, { backgroundColor: capsuleTones(accent, sheet, cardColour)[1] }]} />
              </View>
            </View>
          </View>
        ) : style.hero === 'echoName' ? (
          // Hibiscus: the name echoed faintly behind a photo and a deep round panel.
          <View style={mini.echoHero}>
            {[0, 1, 2, 3].map(i => (
              <Text key={i} style={[mini.echoRow, { color: withAlpha(isDarkColor(heroColours[0]) ? '#FFFFFF' : '#26201E', 0.1) }]} numberOfLines={1}>NAME NAME NAME</Text>
            ))}
            <View style={[mini.echoPhoto, { backgroundColor: photoFill }]} />
            <View style={[mini.echoPanel, { backgroundColor: blend(accent, '#000000', 0.45) }]}>
              <Text style={[mini.echoName, { color: blend(accent, '#FFFFFF', 0.62) }]} numberOfLines={1}>NAME</Text>
            </View>
          </View>
        ) : style.hero === 'storefrontBanner' ? (
          // Storefront: a full-width photo, then a soft band with the name in slanted caps.
          <View style={mini.storeHero}>
            <View style={[mini.storePhoto, { backgroundColor: photoFill }]}>
              <View style={mini.smallLogo}>{logo}</View>
            </View>
            <View style={[mini.storeBand, { backgroundColor: blend(accent, '#FFFFFF', 0.82) }]}>
              <Text style={[mini.slantTitle, { color: blend(accent, '#1A0F12', 0.55) }]} numberOfLines={1}>NAME</Text>
            </View>
          </View>
        ) : style.hero === 'pinboardHeader' ? (
          // Pinboard: three rounded pins side by side, all one height, then the logo beside the name.
          <View style={mini.pinHero}>
            <View style={mini.pinBoard}>
              {[0, 1, 2].map(i => (
                <View key={i} style={[mini.pin, { backgroundColor: photoFill }]} />
              ))}
            </View>
            <View style={mini.pinIdentity}>
              <View style={mini.pinLogo}>{logo}</View>
              <Text style={[mini.pinName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#26201E' }]} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            </View>
          </View>
        ) : style.hero === 'atelierLetterhead' ? (
          <View style={{ paddingHorizontal: 8, paddingTop: 9 }}>
            <View style={{ height: 1, backgroundColor: withAlpha(isDarkColor(heroColours[0]) ? '#FFFFFF' : '#26201E', 0.6) }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 }}>
              <View style={{ width: 28, height: 2, backgroundColor: withAlpha(accent, 0.8) }} />
              <View style={mini.smallLogo}>{logo}</View>
            </View>
            <Text style={{ fontFamily: 'Bellefair-Regular', fontSize: 21, color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#26201E' }} numberOfLines={1}>{tr('shared.newc.atelier')}</Text>
            <View style={{ height: 1, backgroundColor: withAlpha(isDarkColor(heroColours[0]) ? '#FFFFFF' : '#26201E', 0.6) }} />
          </View>
        ) : style.hero === 'portfolioFront' ? (
          <View style={{ paddingHorizontal: 5, paddingTop: 5 }}>
            <View style={{ height: 41, borderRadius: 5, backgroundColor: photoFill, overflow: 'hidden' }}>
              {backgroundImage ? <Image source={{ uri: backgroundImage }} style={StyleSheet.absoluteFill} resizeMode="cover" fadeDuration={0} /> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 }}>
              <View style={mini.smallLogo}>{logo}</View>
              <Text style={{ fontFamily: 'GildaDisplay-Regular', fontSize: 13, color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#26201E' }} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            </View>
          </View>
        ) : style.hero === 'cover' ? (
          <>
            <View style={[mini.coverLogo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
            <Text style={mini.coverName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            <View style={mini.pillRow}>
              <View style={mini.pill} />
              <View style={mini.pill} />
            </View>
          </>
        ) : style.hero === 'masthead' ? (
          // Arch: the name on top, the arched logo beside the About.
          <>
            <Text style={mini.mastName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            <View style={mini.sideRow}>
              <View style={mini.smallLogo}>{logo}</View>
              <View style={mini.sideLines}>
                <View style={mini.heroBar} />
                <View style={[mini.heroBar, mini.heroBarShort]} />
              </View>
            </View>
          </>
        ) : style.hero === 'glowWelcome' ? (
          // Outline: the logo glowing on the left, the name handwritten over capitals.
          <View style={mini.sideRow}>
            <View style={[mini.smallLogo, mini.outlineGlow, { shadowColor: accent, backgroundColor: withAlpha(accent, 0.18) }]}>{logo}</View>
            <View style={mini.sideLines}>
              <Text style={withScriptRoom([mini.outlineScript, { color: ink }])} numberOfLines={1}>Name</Text>
              <Text style={[mini.outlineCaps, { color: ink }]} numberOfLines={1}>HERE</Text>
            </View>
          </View>
        ) : style.hero === 'sideBySide' ? (
          // Framed: the logo left, the name and About right.
          <View style={mini.sideRow}>
            <View style={mini.smallLogo}>{logo}</View>
            <View style={mini.sideLines}>
              <Text style={mini.sideName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
              <View style={mini.heroBar} />
              <View style={[mini.heroBar, mini.heroBarShort]} />
            </View>
          </View>
        ) : style.hero === 'appHeader' ? (
          // Pure: the logo left, the name and a line beside it.
          <View style={[mini.sideRow, mini.appRow]}>
            <View style={mini.smallLogo}>{logo}</View>
            <View style={mini.sideLinesLeft}>
              <Text style={mini.appName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
              <View style={[mini.heroBar, mini.heroBarShort]} />
            </View>
          </View>
        ) : style.hero === 'archWindow' ? (
          // Retreat: their photo in an arched window, the name under it.
          <View style={mini.archWindowHero}>
            <View style={[mini.archWindow, { backgroundColor: blend(accent, '#FFFFFF', 0.35) }]} />
            <Text style={mini.archWindowName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
          </View>
        ) : style.hero === 'colourBlock' ? (
          // Riviera: the name in a fat italic on a block of the accent, the logo over its corner.
          <View style={[mini.colourBlock, { backgroundColor: accent }]}>
            <Text style={[mini.colourBlockName, { color: isDarkColor(accent) ? '#FFFFFF' : '#1A1512' }]} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            <View style={mini.colourBlockLogo}>{logo}</View>
          </View>
        ) : style.hero === 'split' ? (
          // Posy: their photo down the left half, the logo and name on the right.
          <View style={mini.splitHero}>
            <View style={[mini.splitPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.35) }]} />
            <View style={mini.splitSide}>
              <View style={mini.smallLogo}>{logo}</View>
              <Text style={mini.splitName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            </View>
          </View>
        ) : style.hero === 'gridHeader' ? (
          // Grid: the logo and name in a box of fine lines, a ruled cell under it.
          <View style={mini.gridHero}>
            <View style={[mini.sideRow, mini.gridHeroTop]}>
              <View style={mini.smallLogo}>{logo}</View>
              <Text style={mini.appName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            </View>
            <View style={mini.gridHeroFoot}>
              <View style={[mini.heroBar, mini.heroBarShort]} />
            </View>
          </View>
        ) : style.hero === 'slateHeader' ? (
          <View style={mini.slateHero}>
            <View style={mini.slateHeroRow}>
              <Text style={[mini.slateHeroName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }]} numberOfLines={1}>{tr('shared.newc.name')}</Text>
              <View style={mini.smallLogo}>{logo}</View>
            </View>
            <View style={[mini.slateHeroRule, { backgroundColor: accent }]} />
            <View style={[mini.heroBar, mini.heroBarShort]} />
          </View>
        ) : style.hero === 'haloHeader' ? (
          <View style={mini.haloHero}>
            <View style={[mini.haloHeroRing, { borderColor: withAlpha(accent, 0.8) }]}>{logo}</View>
            <Text style={[mini.haloHeroName, { color: isDarkColor(heroColours[0]) ? '#FFFFFF' : '#1F1A1C' }]} numberOfLines={1}>{tr('shared.newc.name')}</Text>
          </View>
        ) : style.hero === 'spa' ? (
          // Spa: a quiet line, the name spaced out, the ringed logo.
          <>
            <Text style={mini.spaName} numberOfLines={1}>N A M E</Text>
            {logo}
          </>
        ) : style.hero === 'editorial' ? (
          // Editorial: the name left in light and bold, a tilted card right.
          <View style={mini.sideRow}>
            <View style={mini.sideLinesLeft}>
              <Text style={mini.edLight} numberOfLines={1}>{tr('shared.newc.name')}</Text>
              <Text style={mini.edBold} numberOfLines={1}>NAME<Text style={{ color: blend(accent, '#FFFFFF', 0.5) }}>{tr('shared.becca.hero.greetingAfter')}</Text></Text>
            </View>
            <View style={mini.smallLogo}>{logo}</View>
          </View>
        ) : style.hero === 'crest' ? (
          // Heritage: a dotted seal round the logo.
          <View style={mini.seal}>{logo}</View>
        ) : style.hero === 'duet' ? (
          // Duet: a welcome card in their card colour.
          <View style={[mini.welcome, { backgroundColor: cardColour }]}>
            <View style={[mini.welcomeLogo, { borderColor: accent }]} />
            <Text style={withScriptRoom([mini.duetScript, { color: accent }])} numberOfLines={1}>{tr('shared.newc.name')}</Text>
          </View>
        ) : style.hero === 'groovy' ? (
          // Groovy: the name on a tilted pill.
          <View style={[mini.badge, { backgroundColor: accent }]}>
            <Text style={mini.groovyName} numberOfLines={1}>name</Text>
          </View>
        ) : style.hero === 'exhibition' ? (
          <View style={mini.sideRow}>
            <Text style={mini.galleryName} numberOfLines={2}>{tr('shared.newc.name')}</Text>
            <View style={mini.smallLogo}>{logo}</View>
          </View>
        ) : style.hero === 'labelCard' ? (
          // Apothecary: the logo, then the name on a double-ruled label.
          <>
            {logo}
            <View style={[mini.labelHero, { backgroundColor: cardColour, borderColor: isDarkColor(cardColour) ? '#F2EDEA' : '#1F1A1C' }]}>
              <View style={[mini.labelHeroInner, { borderColor: withAlpha(accent, 0.7) }]} />
              <Text style={[mini.tagName, { color: isDarkColor(cardColour) ? '#F7F1F3' : '#1F1A1C' }]} numberOfLines={1}>NAME</Text>
            </View>
          </>
        ) : style.hero === 'blockName' ? (
          // Snapshot: photos edge to edge, the name on an accent block.
          <View style={mini.blockHero}>
            <View style={mini.blockPhotos}>
              <View style={mini.blockPhoto} />
              <View style={[mini.blockPhoto, mini.blockPhotoMid]} />
              <View style={mini.blockPhoto} />
            </View>
            <View style={[mini.blockBox, { backgroundColor: accent }]}>
              <Text style={mini.blockName} numberOfLines={1}>NAME</Text>
            </View>
          </View>
        ) : style.hero === 'signed' ? (
          // Signature: the ringed logo on the left, the signed name beside it.
          <View style={mini.signedRow}>
            {logo}
            <Text style={withScriptRoom(mini.signedName)} numberOfLines={1}>{tr('shared.newc.name')}</Text>
          </View>
        ) : style.hero === 'quietBand' ? (
          <View style={mini.quietBand}>
            <Text style={mini.quietName} numberOfLines={1}>NAME</Text>
          </View>
        ) : style.hero === 'veil' ? (
          // Sheer: an oval round the logo and spaced caps, on the page's veil.
          <View style={mini.veil}>
            {style.bareVeil ? (
              <View style={[mini.veilLogo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
            ) : (
              <View style={mini.veilOval}>
                <View style={[mini.veilLogo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
              </View>
            )}
            <Text style={mini.veilName} numberOfLines={1}>N A M E</Text>
          </View>
        ) : style.hero === 'pressed' ? (
          // Embossed: the name pressed into the theme backdrop, in its own colour.
          <Text style={[mini.pressName, { color: heroPress(heroColours[0]).face, textShadowColor: heroPress(heroColours[0]).edges.shade }]} numberOfLines={1}>name</Text>
        ) : style.hero === 'callingCard' ? (
          // Calling Card: satin in the theme colour, and a card in the card colour held by a clip.
          <>
            <LinearGradient
              colors={[blend(heroColours[0], '#000000', 0.25), heroColours[0], blend(heroColours[0], '#000000', 0.25), blend(heroColours[0], '#FFFFFF', 0.35), blend(heroColours[0], '#000000', 0.25)]}
              start={{ x: 0, y: 0.2 }}
              end={{ x: 1, y: 0.8 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={[mini.callingCard, { backgroundColor: cardColour }]}>
              <View style={[mini.callingClip, { backgroundColor: accent }]} />
              {logo}
              <Text style={withScriptRoom([mini.callingName, { color: callingCardInk(accent, cardColour) }])} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            </View>
          </>
        ) : style.hero === 'productPage' ? (
          // Boutique: a product page, the logo on their colour, their card colour under it with the name.
          <View style={mini.productWrap}>
            <View style={[mini.productPhoto, { backgroundColor: accent }]}>{logo}</View>
            <View style={[mini.productPanel, { backgroundColor: cardColour }]}>
              <Text style={[mini.productTitle, { color: isDarkColor(cardColour) ? '#F7F1F3' : '#1F1A1C' }]} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            </View>
          </View>
        ) : style.hero === 'gazette' ? (
          // Gazette: a newsprint front page with a blackletter masthead.
          <View style={[mini.newsPaper, { backgroundColor: cardColour }]}>
            <View style={[mini.paperRule, { borderColor: gazetteInk }]} />
            <Text style={[mini.blackletter, { color: gazetteInk }]} numberOfLines={1}>The Gazette</Text>
            <View style={[mini.paperRule, { borderColor: gazetteInk }]} />
            <Text style={[mini.headline, { color: gazetteInk }]} numberOfLines={1}>AMARA</Text>
          </View>
        ) : style.hero === 'studio' ? (
          // Studio: a deep bar with the pressed wordmark, then a photo with huge caps across it.
          <View style={mini.studioWrap}>
            <View style={[mini.studioBar, { backgroundColor: blend(accent, '#000000', isDarkColor(accent) ? 0.25 : 0.5) }]}>
              <Text style={[mini.studioHeadline, { color: blend(accent, '#FFFFFF', 0.72) }]} numberOfLines={1}>
                LASHES<Text style={mini.studioScript}> & </Text>BROWS.
              </Text>
            </View>
            <View style={[mini.studioPhoto, { backgroundColor: accent }]}>
              <View style={mini.studioLogo}>{logo}</View>
              <Text style={[mini.studioWordmark, { color: blend(accent, '#000000', isDarkColor(accent) ? 0.3 : 0.18), textShadowColor: isDarkColor(accent) ? 'rgba(0,0,0,0.6)' : 'rgba(60,40,36,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }]} numberOfLines={1}>amara.</Text>
            </View>
          </View>
        ) : style.hero === 'lounge' ? (
          // Lounge: a rounded-top panel of their colour, the name in tall caps cut out of the page near its foot.
          <View style={[mini.loungePanel, { backgroundColor: accentOnSheet(accent, sheet, 3) }]}>
            <Text style={[mini.loungeName, { color: sheet }]} numberOfLines={1}>NAME</Text>
          </View>
        ) : style.hero === 'softCard' ? (
          // Soft Focus: a tinted card with a wave, the round logo beside heavy caps.
          <View style={[mini.softCard, { backgroundColor: blend(accent, '#FFFFFF', 0.72) }]}>
            <View style={[mini.softWave, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
            <View style={[mini.logo, mini.softLogo, { backgroundColor: blend(accent, '#FFFFFF', 0.5) }]} />
            <Text style={mini.softName} numberOfLines={2}>NAME</Text>
          </View>
        ) : style.hero === 'hushFan' ? (
          // Hush: the name in light italic over three photos in their own boxes.
          <View style={mini.stack}>
            <Text style={mini.hushName} numberOfLines={1}>name</Text>
            <View style={mini.hushBoxes}>
              {[0, 1, 2].map(index => (
                <View key={index} style={[mini.hushBox, { backgroundColor: sheet }]}>
                  <View style={[mini.hushBoxPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.45) }]} />
                </View>
              ))}
            </View>
          </View>
        ) : style.hero === 'stripes' ? (
          // Stripes: a full-width strip of their colour, a pearl-ringed logo, the name in spaced serif caps.
          <View style={[mini.stripeHero, { backgroundColor: stripeColours(accent).strong, borderColor: stripeColours(accent).line }]}>
            <View style={[mini.logo, mini.stripeLogo]} />
            <Text style={[mini.stripeName, { color: isDarkColor(stripeColours(accent).strong) ? '#F7F1F3' : '#1F1A1C' }]} numberOfLines={1}>NAME</Text>
          </View>
        ) : style.hero === 'bow' ? (
          // Bow: their photo with a ribbon down it and a bow on top.
          <View style={mini.bowWrap}>
            <View style={[mini.bowPhoto, { backgroundColor: blend(accent, '#FFFFFF', 0.6) }]}>
              <View style={[mini.bowRibbon, { backgroundColor: ribbonColours(accent).satin }]} />
            </View>
            <View style={mini.bowKnot}><BowGlyph width={22} accent={accent} /></View>
            <Text style={mini.bowName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
          </View>
        ) : style.hero === 'titlePage' ? (
          // Novel: a title page, the logo ringed, the name in old type over an ornament.
          <>
            <View style={[mini.doubleRing, { borderColor: blend(accent, '#FFFFFF', 0.4) }]}>{logo}</View>
            <Text style={mini.titlePageName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
            <View style={[mini.titlePageRule, { backgroundColor: blend(accent, '#FFFFFF', 0.4) }]} />
          </>
        ) : style.hero === 'poster' ? (
          <>
            {logo}
            <Text style={mini.posterName} numberOfLines={1}>{tr('shared.newc.name')}</Text>
          </>
        ) : logo}
      </LinearGradient>
      <View style={[mini.body, veilPage ? (style.bareVeil ? mini.veilBare : mini.veilGlass) : backgroundImage && !style.barePage ? [mini.floatingBody, { backgroundColor: sheet }] : null]}>
        {style.pagePattern ? <PagePattern pattern={style.pagePattern} accent={accent} onDark={isDarkColor(sheet)} /> : null}
        {style.policies === 'band' ? (
          <View style={[mini.band, { backgroundColor: accent }]} />
        ) : null}
        {style.heading === 'legend' || style.heading === 'scriptLegend' ? (
          <View style={[mini.legendBox, { borderColor: withAlpha(accent, 0.6) }]}>
            <Text style={withScriptRoom([mini.legend, style.heading === 'scriptLegend' && [mini.scriptLegend, style.legendScriptFont && { fontFamily: style.legendScriptFont, fontSize: 14 }, { color: ink }], style.heading === 'legend' && { color: accent }, { backgroundColor: sheet }])}>{tr('shared.newc.services')}</Text>
            <View style={[mini.bar, { backgroundColor: line, marginTop: 6 }]} />
            <View style={[mini.bar, mini.barShort, { backgroundColor: line }]} />
          </View>
        ) : (
          <>
            {style.portfolioFirst ? photoRow : null}
            {dividerNode}
            {headingNode}
            {style.cards === 'window' ? (
              // Desktop: the services in a window with a chrome title bar.
              <View style={[mini.osWindow, { backgroundColor: cardColour }]}>
                <View style={mini.osBar}>
                  {OS_BUBBLES.map(colour => <View key={colour} style={[mini.osBubble, { backgroundColor: colour }]} />)}
                  <Text style={mini.osTitle} numberOfLines={1}>{heading.text}</Text>
                </View>
                <View style={mini.osInner}>
                  {serviceCard(0)}
                  {serviceCard(1)}
                </View>
              </View>
            ) : style.cards === 'rail' ? (
              // Stepped: the services beside a solid rail in the ink, its title turned up it.
              <View style={mini.railRow}>
                <View style={[mini.rail, { backgroundColor: ink }]}>
                  <View style={mini.railTurn}>
                    <Text style={[mini.railTitle, { color: sheet }]} numberOfLines={1}>{heading.text}</Text>
                  </View>
                </View>
                <View style={mini.railBody}>
                  {serviceCard(0)}
                  {serviceCard(1)}
                </View>
              </View>
            ) : style.serviceLayout === 'tiles' ? (
              <View style={mini.tileRow}>
                {serviceCard(0)}
                {serviceCard(1)}
              </View>
            ) : (
              <>
                {serviceCard(0)}
                {serviceCard(1)}
              </>
            )}
          </>
        )}
      </View>
      {/* Riviera: the Book bar pinned over the foot of the page. */}
      {style.pinnedBookBar ? (
        <View style={[mini.pinnedBar, style.buttonShape === 'square' && mini.pinnedBarSquare, { backgroundColor: cardColour }]}>
          <View style={[mini.bar, mini.pinnedBarText, { backgroundColor: pinnedInk }]} />
          <View style={[mini.pinnedBarButton, style.buttonShape === 'square' && mini.pinnedBarSquare, { backgroundColor: accent }]} />
        </View>
      ) : null}
    </View>
  );
});

const OPTION_WIDTH = 116;
const OPTION_GAP = 12;
const RAIL_END = 4;

const styles = StyleSheet.create({
  rail: { gap: OPTION_GAP, paddingVertical: 4, paddingRight: RAIL_END },
  option: { width: OPTION_WIDTH },
  locked: { opacity: 0.6 },
  frame: { borderWidth: 1.5, borderRadius: 16, overflow: 'hidden' },
  frameOn: { borderWidth: 2.5 },
  lock: {
    position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  name: { fontFamily: 'BakbakOne-Regular', fontSize: 13, marginTop: 8 },
  description: { fontSize: 11, lineHeight: 14, marginTop: 2 },
});

const mini = StyleSheet.create({
  // Raw, Lookbook and Cover Story (2026-11-29).
  rawRow: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' },
  rawTitle: { fontFamily: 'Archivo-ExtraBold', fontSize: 9 },
  rawNumber: { fontFamily: RAW_MONO, fontSize: 8 },
  lookLabel: { fontFamily: 'HankenGrotesk-Medium', fontSize: 5, letterSpacing: 1.5 },
  lookTitle: { fontFamily: 'Bellefair-Regular', fontSize: 10, letterSpacing: 1.5 },
  mastStack: { alignSelf: 'stretch' },
  mastTitle: { fontFamily: 'Gloock-Regular', fontSize: 12, lineHeight: 15 },
  mastThick: { height: 1.5, marginTop: 1 },
  mastThin: { height: StyleSheet.hairlineWidth * 2, marginTop: 1 },
  thickRuleCard: { borderTopWidth: 1.5, borderBottomWidth: 0, borderRadius: 0 },
  squareBook: { width: 16, height: 7, borderRadius: 1 },
  stepNumber: { width: 10, height: 11, borderWidth: 1, borderRadius: 1 },
  osWindow: { borderRadius: 4, borderWidth: 1, borderColor: '#2B2F36', overflow: 'hidden' },
  osBar: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 3, paddingVertical: 2, backgroundColor: '#D6DCE2', borderBottomWidth: 1, borderBottomColor: '#2B2F36' },
  osBubble: { width: 4, height: 4, borderRadius: 2 },
  osTitle: { marginLeft: 2, fontFamily: 'Montserrat-ExtraBold', fontSize: 5, color: '#1B1E22' },
  osInner: { paddingHorizontal: 4 },
  velvetPill: { alignSelf: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 5, paddingVertical: 1 },
  velvetText: { fontFamily: 'Montserrat-Medium', fontSize: 7, letterSpacing: 0.6 },
  velvetLead: { fontFamily: 'Jost-Light' },
  osPill: { width: 14, height: 6, borderRadius: 3, borderWidth: 1, borderColor: '#2B2F36', backgroundColor: '#D6DCE2' },
  railRow: { flexDirection: 'row', gap: 4, minHeight: 50 },
  rail: { width: 11, borderRadius: 2, overflow: 'hidden' },
  // Turned a quarter left about its middle, so the title reads up from the rail's foot.
  railTurn: { position: 'absolute', width: 60, height: 11, left: -24.5, bottom: 28.5, transform: [{ rotate: '-90deg' }] },
  railTitle: { fontFamily: 'Anton-Regular', fontSize: 7, lineHeight: 11, letterSpacing: 0.6 },
  railBody: { flex: 1 },
  outlineBook: { width: 16, height: 7, borderRadius: 1, borderWidth: 1 },
  lookPhoto: { borderRadius: 0 },
  contentsNumber: { fontFamily: 'Gloock-Regular', fontSize: 10 },
  monoHero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  rawHero: { flex: 1, paddingTop: 8 },
  rawName: { fontFamily: 'Archivo-ExtraBold', fontSize: 17, lineHeight: 17, letterSpacing: -0.8, paddingHorizontal: 7, marginBottom: 4 },
  rawPhoto: { flex: 1, borderTopWidth: 1.5 },
  crossStack: { alignItems: 'center' },
  crossScript: { fontFamily: 'MrsSaintDelafield-Regular', fontSize: 16, lineHeight: 24, marginTop: -14, marginLeft: 16, paddingHorizontal: 4 },
  crossHero: { flex: 1, paddingHorizontal: 8, paddingTop: 10 },
  crossName: { fontFamily: 'DMSerifDisplay-Regular', fontSize: 20, lineHeight: 20 },
  crossCircle: { position: 'absolute', width: 34, height: 34, borderRadius: 17 },
  backdropHero: { flex: 1, alignItems: 'center', overflow: 'hidden', paddingTop: 8 },
  backdropPhoto: { width: '62%', height: 48, borderRadius: 18, opacity: 0.8 },
  backdropName: { fontFamily: 'InstrumentSerif-Regular', fontSize: 20, lineHeight: 22, marginTop: -6, transform: [{ scaleY: 1.12 }] },
  backdropTitle: { borderBottomWidth: 1, paddingBottom: 2, alignSelf: 'stretch' },
  backdropTitleText: { fontFamily: 'Montserrat-Medium', fontSize: 7, letterSpacing: 1.6 },
  backdropCards: { flexDirection: 'row', gap: 3, overflow: 'hidden' },
  backdropCard: { width: 22, height: 28, borderRadius: 1 },
  spotHero: { flex: 1, overflow: 'hidden' },
  spotPhoto: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '60%', opacity: 0.85 },
  spotName: { position: 'absolute', left: 8, bottom: 8 },
  spotScript: { fontFamily: 'Parisienne-Regular', fontSize: 14, lineHeight: 22, marginBottom: -7, marginLeft: 6, paddingHorizontal: 2 },
  spotCaps: { fontFamily: 'DMSerifDisplay-Regular', fontSize: 16, lineHeight: 18 },
  signpostHero: { alignSelf: 'stretch', marginHorizontal: -8, marginTop: -6 },
  mosaicRow: { flexDirection: 'row' },
  cocoaPhoto: { height: 30 },
  blushHero: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 6, marginHorizontal: -8 },
  blushMark: { fontFamily: 'Archivo-ExtraBold', fontSize: 8, lineHeight: 10, color: '#FFFFFF' },
  blushWelcome: { fontFamily: 'Archivo-ExtraBold', fontSize: 17, lineHeight: 20, letterSpacing: -1, color: '#FFFFFF', marginTop: 2 },
  blushDots: { flexDirection: 'row', gap: 3, marginTop: 3 },
  blushDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#FFFFFF' },
  blushTitle: { fontFamily: 'Archivo-ExtraBold', fontSize: 13, lineHeight: 16, letterSpacing: -0.7, textAlign: 'center', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 3 },
  blushGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  blushBox: { width: '47%', borderRadius: 4, alignItems: 'center', gap: 3, paddingVertical: 5 },
  blushPill: { width: 12, height: 5, borderRadius: 3 },
  bulletinHero: { alignSelf: 'stretch' },
  bulletinName: { fontFamily: 'Montserrat-ExtraBold', fontSize: 15, lineHeight: 15, letterSpacing: -0.8 },
  bulletinStrip: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  bulletinPhoto: { flex: 1.3, height: 22 },
  bulletinRound: { width: 22, height: 22, borderRadius: 11 },
  bulletinTitle: { fontFamily: 'Montserrat-ExtraBold', fontSize: 13, lineHeight: 15, letterSpacing: -0.6 },
  bulletinRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 3 },
  bulletinBook: { width: 12, height: 6, borderRadius: 3 },
  cocoaPill: { height: 6, marginHorizontal: 10, marginTop: -3, borderRadius: 3, backgroundColor: '#3E2B23' },
  cocoaName: { fontFamily: 'Montserrat-Medium', fontSize: 9, lineHeight: 12, letterSpacing: 3, textAlign: 'center', marginTop: 3 },
  cocoaAsk: { fontFamily: 'Sacramento_400Regular', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  cocoaTitle: { fontFamily: 'Sacramento_400Regular', fontSize: 18, lineHeight: 26, textAlign: 'center' },
  cocoaBand: { backgroundColor: '#3E2B23', marginHorizontal: -6, paddingHorizontal: 6, paddingVertical: 4, gap: 4 },
  cocoaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cocoaRound: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#F7EADF' },
  cocoaTab: { width: 14, height: 5, borderRadius: 1.5, backgroundColor: '#F7EADF' },
  mosaicPhoto: { flex: 1, height: 30 },
  mosaicSquare: { flex: 1, height: 30, paddingHorizontal: 4, paddingTop: 2 },
  mosaicAbout: { fontFamily: 'Jost-Light', fontSize: 13, lineHeight: 17 },
  mosaicTitle: { fontFamily: 'Jost-Light', fontSize: 12, lineHeight: 16, letterSpacing: 3, textAlign: 'center' },
  mosaicTiles: { flexDirection: 'row', gap: 5 },
  mosaicTilePhoto: { height: 26 },
  mosaicTileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mosaicBook: { width: 12, height: 6, borderWidth: 1 },
  maisonName: { fontFamily: 'TenorSans_400Regular', fontSize: 11, lineHeight: 14, letterSpacing: 0.6, color: '#FFFFFF', textAlign: 'center', marginBottom: 6 },
  maisonBookNow: { width: '78%', height: 7, backgroundColor: '#FFFFFF' },
  maisonBand: { height: 6 },
  maisonTitle: { fontFamily: 'CormorantGaramond-Light', fontSize: 16, lineHeight: 19 },
  maisonBook: { width: 18, height: 8, borderWidth: 1 },
  afterglowPair: { alignItems: 'center' },
  afterglowHeavy: { fontFamily: 'LeagueSpartan-ExtraBold', fontSize: 15, lineHeight: 17, letterSpacing: -0.6, marginRight: 14 },
  afterglowScript: { fontFamily: 'Sacramento_400Regular', fontSize: 15, lineHeight: 23, marginTop: -13, marginLeft: 22, paddingHorizontal: 3, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 4 },
  afterglowHero: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', height: 60 },
  afterglowName: { fontFamily: 'LeagueSpartan-ExtraBold', fontSize: 30, lineHeight: 32, letterSpacing: -1.4 },
  afterglowBy: { fontFamily: 'Sacramento_400Regular', fontSize: 23, lineHeight: 35, marginTop: -20, marginLeft: 16, paddingHorizontal: 4, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 5 },
  afterglowCard: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 13, borderRadius: 1, paddingHorizontal: 4, shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  afterglowPill: { width: 14, height: 7, borderWidth: 1, borderRadius: 4 },
  zineStrip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 13, paddingHorizontal: 4, transform: [{ rotate: '-1deg' }] },
  zineSticker: { width: 11, height: 11, borderRadius: 6 },
  zineCaps: { fontFamily: 'Anton-Regular', fontSize: 17, lineHeight: 22 },
  zineHero: { alignSelf: 'stretch', justifyContent: 'center', height: 60, paddingHorizontal: 8, overflow: 'hidden' },
  zineDot: { position: 'absolute', right: -14, top: -14, width: 40, height: 40, borderRadius: 20, opacity: 0.55 },
  zineWelcome: { fontFamily: 'Anton-Regular', fontSize: 13, lineHeight: 17 },
  zineName: { fontFamily: 'Anton-Regular', fontSize: 22, lineHeight: 27, marginTop: -4 },
  salonCard: { flexDirection: 'row', height: 34, borderWidth: 1, borderRadius: 2, overflow: 'hidden' },
  salonWords: { flex: 1, justifyContent: 'space-between', padding: 4 },
  salonTag: { width: 16, height: 6, borderRadius: 3 },
  salonPhoto: { width: 30, alignSelf: 'stretch' },
  salonLabel: { fontFamily: 'Jost-Regular', fontSize: 8, lineHeight: 11, letterSpacing: 1.4 },
  salonHero: { alignSelf: 'stretch', height: 70, borderRadius: 2, justifyContent: 'flex-end', alignItems: 'flex-end', paddingHorizontal: 8, paddingBottom: 6 },
  salonName: { fontFamily: SALON_SCRIPT, fontSize: 22, lineHeight: 30, color: '#FFFFFF', transform: [{ rotate: '-8deg' }] },
  teahouseRow: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 16, paddingHorizontal: 5 },
  teahousePrice: { width: 12, height: 4, borderRadius: 2 },
  teahouseTitle: { fontFamily: TEAHOUSE_MEDIUM, fontSize: 15, lineHeight: 19 },
  teahouseHero: { alignSelf: 'stretch', height: 70, gap: 3 },
  teahouseWide: { height: 34, alignItems: 'center', justifyContent: 'center' },
  teahouseName: { fontFamily: TEAHOUSE_HEAVY, fontSize: 20, lineHeight: 25, letterSpacing: -0.8 },
  teahouseTiles: { flexDirection: 'row', gap: 3 },
  teahouseTile: { flex: 1, height: 16 },
  teahouseSwatches: { flexDirection: 'row', height: 8 },
  teahouseSwatch: { flex: 1 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, borderBottomWidth: 1 },
  brandArrow: { width: 8, height: 3, borderRadius: 1.5 },
  brandLabel: { fontFamily: BOARD_SANS_MEDIUM, fontSize: 9, lineHeight: 12, letterSpacing: 1.6 },
  brandHero: { alignSelf: 'stretch', gap: 4, paddingHorizontal: 4, paddingTop: 2 },
  brandPhoto: { height: 46, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontFamily: 'Shrikhand_400Regular', fontSize: 15, lineHeight: 21 },
  brandSwatches: { flexDirection: 'row', height: 12, borderRadius: 4, overflow: 'hidden' },
  brandSwatch: { flex: 1 },
  linenSwipe: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, height: 40 },
  linenSide: { width: 10, height: 28, borderRadius: 4, opacity: 0.7 },
  linenCard: { width: 36, height: 40, borderRadius: 6, borderWidth: 2 },
  linenTitle: { fontFamily: LINEN_SERIF, fontSize: 15, lineHeight: 16 },
  linenHero: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', height: 70, gap: 6 },
  linenLogo: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, marginBottom: 3 },
  linenName: { fontFamily: LINEN_SERIF, fontSize: 25, lineHeight: 28, letterSpacing: 1 },
  linenPill: { width: 44, height: 10, borderRadius: 5 },
  parlourRow: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 13 },
  parlourRadio: { width: 9, height: 9, borderRadius: 4.5, borderWidth: 1 },
  parlourCaps: { fontFamily: PARLOUR_CAPS, fontSize: 17, lineHeight: 20, letterSpacing: 0.3 },
  parlourHero: { alignSelf: 'stretch', justifyContent: 'center', height: 70, paddingHorizontal: 8, borderWidth: 1, borderBottomWidth: 0 },
  parlourPhoto: { width: 13, height: 13, borderRadius: 6.5 },
  parlourName: { fontFamily: PARLOUR_CAPS, fontSize: 25, lineHeight: 28, letterSpacing: 0.5 },
  parlourBook: { alignSelf: 'stretch', height: 9, marginTop: 2 },
  pinstripePair: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  pinstripeCaps: { fontFamily: 'BodoniModa-Regular', fontSize: 15, lineHeight: 18, transform: [{ scaleX: PINSTRIPE_SQUEEZE }] },
  pinstripeScript: { fontFamily: 'MonsieurLaDoulaise-Regular', fontSize: 17, lineHeight: 24, marginLeft: 0, paddingHorizontal: 3 },
  pinstripeHero: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 60 },
  pinstripeName: { fontFamily: 'BodoniModa-Regular', fontSize: 17, lineHeight: 22, transform: [{ scaleX: PINSTRIPE_SQUEEZE }] },
  pinstripeBy: { fontFamily: 'MonsieurLaDoulaise-Regular', fontSize: 19, lineHeight: 28, marginLeft: -4, paddingHorizontal: 3 },
  pinstripePill: { width: 14, height: 7, borderWidth: 1, borderStyle: 'dashed', borderRadius: 4 },
  zebraTitle: { fontFamily: 'Italianno-Regular', fontSize: 20, lineHeight: 24, paddingHorizontal: 3, textAlign: 'center' },
  zebraRow: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 12, borderWidth: 1, borderRadius: 2, paddingHorizontal: 4 },
  zebraArrow: { fontSize: 8, lineHeight: 10 },
  billboardTitle: { fontFamily: BILLBOARD_HEAVY, fontSize: 14, lineHeight: 16, textAlign: 'center', alignSelf: 'stretch' },
  billboardHero: { alignSelf: 'stretch', height: 70, justifyContent: 'space-between' },
  billboardStrip: { height: 7 },
  billboardStage: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 6 },
  billboardWords: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  billboardName: { fontFamily: BILLBOARD_HEAVY, fontSize: 15, lineHeight: 17 },
  billboardLine: { width: 34, height: 3, borderRadius: 1, marginTop: 3, opacity: 0.9 },
  billboardFigure: { width: 20, height: 44, borderTopLeftRadius: 10, borderTopRightRadius: 10, marginRight: 6, marginBottom: -7 },
  zebraHero: { alignSelf: 'stretch', alignItems: 'center', height: 60, justifyContent: 'center', overflow: 'hidden' },
  zebraCard: { paddingHorizontal: 10, paddingVertical: 3, alignItems: 'center' },
  zebraHeavy: { fontFamily: 'Archivo-ExtraBold', fontSize: 18, lineHeight: 21, letterSpacing: -0.6 },
  zebraScript: { fontFamily: 'Italianno-Regular', fontSize: 14, lineHeight: 16, marginTop: -4, paddingHorizontal: 3 },
  afterDarkTitle: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 3 },
  afterDarkSerif: { fontFamily: 'CormorantGaramond-Light', fontSize: 11, lineHeight: 15, letterSpacing: 0.6, marginRight: -6 },
  afterDarkScript: { fontFamily: 'MeaCulpa-Regular', fontSize: 16, lineHeight: 20, paddingHorizontal: 2, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 4 },
  afterDarkHero: { alignSelf: 'stretch', alignItems: 'center', height: 60, justifyContent: 'center' },
  afterDarkLead: { fontFamily: 'CormorantGaramond-Light', fontSize: 10, lineHeight: 13, letterSpacing: 1.5 },
  afterDarkName: { fontFamily: 'MeaCulpa-Regular', fontSize: 26, lineHeight: 34, paddingHorizontal: 4, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 5 },
  plushPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  plushPill: { width: '47%', height: 11, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  plushTitle: { fontFamily: 'Jost-Light', fontSize: 11, lineHeight: 16, letterSpacing: 0.8, textAlign: 'center' },
  plushHero: { alignSelf: 'stretch', alignItems: 'center', height: 60, justifyContent: 'center' },
  plushName: { fontFamily: 'Jost-Light', fontSize: 13, lineHeight: 19, letterSpacing: 2.6, paddingLeft: 2.6 },
  reelBook: { width: 22, height: 9, borderRadius: 5, borderWidth: 1, marginLeft: 6 },
  reelTitle: { alignItems: 'center' },
  reelTitleScript: { fontFamily: 'MrsSaintDelafield-Regular', fontSize: 22, lineHeight: 30, marginBottom: -12, paddingHorizontal: 8 },
  reelTitleCaps: { fontFamily: 'Montserrat-ExtraBold', fontSize: 10, lineHeight: 13 },
  reelHero: { alignSelf: 'stretch', flexDirection: 'row', height: 60, paddingLeft: 10 },
  reelWords: { flex: 1, justifyContent: 'center' },
  reelScript: { fontFamily: 'MrsSaintDelafield-Regular', fontSize: 30, lineHeight: 40, paddingHorizontal: 6, marginHorizontal: -6 },
  reelCaps: { fontFamily: 'Montserrat-ExtraBold', fontSize: 8, lineHeight: 10, marginLeft: 14, marginTop: -6 },
  reelFilm: { width: 30, height: 64, marginTop: -4, paddingVertical: 4, alignItems: 'center', gap: 3, transform: [{ rotate: '1.5deg' }] },
  reelFrame: { width: 20, height: 26 },
  glazePanel: { borderRadius: 6, borderWidth: 1, padding: 4, gap: 4 },
  glazeTabs: { flexDirection: 'row', gap: 4 },
  glazeCards: { flexDirection: 'row', gap: 3 },
  glazeCard: { flex: 1, borderRadius: 3, padding: 2, gap: 2 },
  glazePhoto: { height: 14, borderRadius: 2 },
  glazeFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  glazePlus: { width: 5, height: 5, borderRadius: 2.5 },
  glazeTitle: { fontFamily: 'Jost-Light', fontSize: 15, lineHeight: 22 },
  glazeHero: { alignSelf: 'stretch', alignItems: 'center', height: 58 },
  glazeName: { fontFamily: 'Fraunces-SoftBlack', fontSize: 30, lineHeight: 38, letterSpacing: -1.2 },
  glazeArch: { position: 'absolute', top: 18, width: '42%', height: 40, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  glazeBook: { position: 'absolute', right: 2, bottom: 6, width: 22, height: 7, borderRadius: 4 },
  tonalCards: { flexDirection: 'row', gap: 4 },
  tonalCard: { flex: 1, borderRadius: 4, padding: 4, gap: 3 },
  tonalWord: { width: '55%', height: 5 },
  tonalPhoto: { height: 18, borderRadius: 3 },
  tonalPill: { height: 6, borderRadius: 3, borderWidth: 1 },
  tonalTitle: { fontFamily: 'Manrope-Bold', fontSize: 14, lineHeight: 18, textAlign: 'center', alignSelf: 'stretch' },
  tonalHero: { alignSelf: 'stretch', gap: 4 },
  tonalWordCard: { borderRadius: 4, paddingVertical: 3, alignItems: 'center' },
  tonalName: { fontFamily: 'BricolageGrotesque-ExtraBold', fontSize: 13, lineHeight: 16, letterSpacing: -0.5 },
  tonalPhotoCard: { borderRadius: 4, overflow: 'hidden', paddingBottom: 4 },
  tonalHeroPhoto: { height: 34 },
  tonalHeroPill: { width: '50%', marginTop: 4, marginLeft: 4 },
  signpostPhoto: { height: 52, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 9 },
  signpostName: { fontFamily: 'Jost-Light', fontSize: 15, letterSpacing: 1.6, color: '#FFFFFF' },
  signpostBar: { height: 8, borderRadius: 4, marginHorizontal: 12, marginTop: -4 },
  signpostLead: { fontFamily: 'Montserrat-ExtraBold', fontSize: 7, lineHeight: 9, letterSpacing: 1.4 },
  signpostBig: { fontFamily: 'Jost-Light', fontSize: 15, lineHeight: 18, letterSpacing: 0.6 },
  signpostPost: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  signpostSign: { width: 26, height: 8, borderRadius: 4 },
  signpostLine: { flex: 1, height: 1 },
  blurHero: { alignSelf: 'stretch', height: 56, paddingHorizontal: 4 },
  blurGhost: { position: 'absolute', left: 0, right: 0, top: 2, textAlign: 'center', fontFamily: 'Anton-Regular', fontSize: 34, lineHeight: 42, textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } },
  blurCrisp: { fontFamily: 'Anton-Regular', fontSize: 17, lineHeight: 22 },
  blurNav: { position: 'absolute', left: 4, right: 4, bottom: 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  blurTitle: { fontFamily: 'Montserrat-ExtraBold', fontSize: 8, lineHeight: 12, letterSpacing: 1.6 },
  blurRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1 },
  blurRing: { width: 16, height: 8, borderRadius: 5, borderWidth: 1 },
  arcHero: { alignSelf: 'stretch', paddingHorizontal: 4 },
  arcName: { fontFamily: 'Anton-Regular', fontSize: 26, lineHeight: 32 },
  arcStrip: { flexDirection: 'row', gap: 2, marginTop: 2 },
  arcCell: { flex: 1, aspectRatio: 1 },
  arcRound: { borderRadius: 99 },
  arcTitle: { fontFamily: 'Anton-Regular', fontSize: 14, lineHeight: 19, textAlign: 'center' },
  arcPlan: { flex: 1, height: 30, borderWidth: 1, borderRadius: 3, padding: 3, justifyContent: 'space-between' },
  arcPlanPill: { alignSelf: 'flex-end', width: 12, height: 5, borderRadius: 3 },
  bentoTop: { alignSelf: 'stretch', marginHorizontal: -8, marginTop: -6 },
  bentoPill: { height: 9, marginHorizontal: 6, marginBottom: 3, borderRadius: 5, alignItems: 'flex-end', padding: 1.5 },
  bentoHero: { height: 54, paddingHorizontal: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  bentoPillBook: { width: 14, height: 6, borderRadius: 3 },
  bentoName: { fontFamily: 'Anton-Regular', fontSize: 26, lineHeight: 32, marginBottom: -6 },
  bentoTitle: { fontFamily: 'Anton-Regular', fontSize: 15, lineHeight: 20 },
  bentoList: { gap: 3 },
  bentoTile: { height: 16, borderWidth: 1, borderRadius: 6, paddingHorizontal: 5, justifyContent: 'center' },
  hazeName: { fontFamily: 'Jost-Light', fontSize: 24, letterSpacing: 2.5 },
  hazeSmall: { fontFamily: 'Jost-Light', fontSize: 12, lineHeight: 14, marginTop: -2 },
  hazeBig: { fontFamily: 'Jost-Light', fontSize: 17, lineHeight: 20, marginTop: -2 },
  hazeTee: { width: 50, height: 6, borderTopWidth: 1, alignItems: 'center', marginBottom: 2 },
  hazeDrop: { width: 1, height: 6 },
  glamHero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  glamName: { fontFamily: 'Lobster_400Regular', fontSize: 20, lineHeight: 28 },
  glamPanel: { width: '70%', height: 14, borderRadius: 5, shadowOpacity: 0.5, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  glamBand: { alignSelf: 'stretch', paddingVertical: 3, alignItems: 'center' },
  glamBandText: { fontFamily: 'Montserrat-Medium', fontSize: 7, letterSpacing: 0.6 },
  statementHero: { flex: 1, justifyContent: 'center', paddingHorizontal: 12 },
  statementName: { fontFamily: 'Archivo-ExtraBold', fontSize: 22, lineHeight: 24, letterSpacing: -0.5 },
  statementUnderRow: { flexDirection: 'row', alignItems: 'flex-start' },
  statementTag: { fontFamily: 'Archivo-ExtraBold', fontSize: 6.5, letterSpacing: 1.2, marginTop: 5 },
  statementTitle: { alignItems: 'center' },
  statementTitleCaps: { fontFamily: 'Archivo-ExtraBold', fontSize: 12, lineHeight: 14 },
  statementTitleScript: { fontFamily: 'Parisienne-Regular', fontSize: 20, lineHeight: 30, marginTop: -12, marginBottom: -8, paddingHorizontal: 6 },
  statementBook: { width: 22, height: 10, borderRadius: 5, marginLeft: 6 },
  headlineHero: { flex: 1, alignItems: 'center', paddingTop: 10, overflow: 'hidden' },
  headlineCaps: { fontFamily: 'Anton-Regular', fontSize: 30, lineHeight: 44, marginTop: -8, marginBottom: -8 },
  headlineScript: { position: 'absolute', top: 6, left: 22, fontFamily: 'MrsSaintDelafield-Regular', fontSize: 22, lineHeight: 34, paddingHorizontal: 4, transform: [{ rotate: '-7deg' }] },
  headlinePhotos: { position: 'absolute', bottom: 0, left: 4, right: 4, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  headlinePhoto: { flex: 1, aspectRatio: 1 },
  mosaicHero: { flex: 1, flexDirection: 'row', gap: 1, backgroundColor: '#000000' },
  mosaicSide: { flex: 0.75, gap: 1 },
  mosaicCell: { flex: 1 },
  mosaicName: { position: 'absolute', left: 0, right: 0, bottom: 8, textAlign: 'center', fontFamily: 'Jost-Light', fontSize: 12, letterSpacing: 2, color: '#FFFFFF' },
  collageTitle: { fontFamily: 'Archivo-ExtraBold', fontSize: 9, textAlign: 'center' },
  nameLine: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 7 },
  nameLineLogo: { width: 14, height: 14, borderRadius: 7 },
  nameLineHero: { flex: 0, height: 34 },
  typeName: { fontFamily: 'Archivo-ExtraBold', fontSize: 11, letterSpacing: -0.1 },
  scriptTabText: { fontFamily: 'GreatVibes_400Regular', fontSize: 10, lineHeight: 13, paddingHorizontal: 2 },
  lookHero: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 1 },
  lookCell: { width: '49.5%', height: '49.5%' },
  lookPlateWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  lookPlate: { paddingHorizontal: 8, paddingVertical: 5 },
  lookName: { fontFamily: 'Bellefair-Regular', fontSize: 8, letterSpacing: 1 },
  coverHero: { flex: 1, paddingHorizontal: 7, paddingTop: 6 },
  objectRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  objectTitle: { fontFamily: 'Anton-Regular', fontSize: 12 },
  objectName: { fontFamily: 'Anton-Regular', fontSize: 44, lineHeight: 52, textAlign: 'center' },
  dollStar: { position: 'absolute', left: 6, top: 4 },
  stickerName: { fontFamily: 'BricolageGrotesque-ExtraBold', fontSize: 30, lineHeight: 36, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0 },
  stickerCaps: { fontFamily: 'BricolageGrotesque-ExtraBold', fontSize: 11 },
  tornBand: { borderRadius: 0, marginHorizontal: -6 },
  chromeFrames: { flexDirection: 'row', justifyContent: 'center' },
  chromeFrame: { width: 26, height: 30, borderWidth: 1, borderRadius: 1, backgroundColor: '#FFFFFF', padding: 2, paddingBottom: 6 },
  chromeName: { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 20, lineHeight: 26, textAlign: 'center', marginTop: 2 },
  chromeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'stretch' },
  chromeLine: { flex: 1, height: 1 },
  chromeTitle: { fontFamily: 'CormorantGaramond-MediumItalic', fontSize: 12, lineHeight: 16 },
  estStrip: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, backgroundColor: '#141112', paddingTop: 4, paddingHorizontal: 6 },
  estFrame: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  estName: { fontFamily: 'BodoniModa-Regular', fontSize: 30, lineHeight: 36, textAlign: 'center', marginTop: 2 },
  estStack: { alignItems: 'center' },
  estScript: { fontFamily: 'PinyonScript_400Regular', fontSize: 15, lineHeight: 23, paddingHorizontal: 4 },
  estLabel: { fontFamily: 'TenorSans_400Regular', fontSize: 5, letterSpacing: 1.5, marginTop: -3 },
  archCard: { borderTopLeftRadius: 40, borderTopRightRadius: 40, paddingTop: 12 },
  artistName: { fontFamily: 'CormorantGaramond-Light', fontSize: 24, lineHeight: 28, letterSpacing: 2, color: '#FFFFFF', textAlign: 'center', marginTop: 14 },
  artistScript: { fontFamily: 'Allura-Regular', fontSize: 18, lineHeight: 27, textAlign: 'center', marginTop: -10, marginLeft: 26, paddingHorizontal: 4 },
  artistRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  artistLead: { fontFamily: 'Allura-Regular', fontSize: 15, lineHeight: 22, paddingHorizontal: 3 },
  artistCaps: { fontFamily: 'CormorantGaramond-Light', fontSize: 11, letterSpacing: 1.5 },
  plannerHero: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 10 },
  plannerName: { flex: 1, fontFamily: 'GreatVibes_400Regular', fontSize: 26, lineHeight: 38, paddingHorizontal: 4 },
  plannerTabs: { gap: 3, alignSelf: 'center' },
  plannerTab: { width: 8, height: 14, borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  plannerRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', borderBottomWidth: 0.5, alignSelf: 'stretch' },
  plannerTitle: { fontFamily: 'GreatVibes_400Regular', fontSize: 16, lineHeight: 24, paddingHorizontal: 3 },
  plannerLabel: { width: 18, height: 2, marginBottom: 5 },
  slotTime: { width: 10, height: 2 },
  slotCard: { flex: 1, height: 10, borderRadius: 3, borderLeftWidth: 2 },
  flourishName: { fontFamily: 'GreatVibes_400Regular', fontSize: 26, lineHeight: 38, paddingHorizontal: 6 },
  flourishFrames: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  flourishFrame: { width: 12, borderWidth: 0.5 },
  swashStack: { alignItems: 'center' },
  swashTitle: { fontFamily: 'GreatVibes_400Regular', fontSize: 17, lineHeight: 24, paddingHorizontal: 4 },
  swashBar: { width: 34, height: 1, borderRadius: 1, marginTop: -3 },
  monogramMark: { width: 58, height: 50 },
  outlineGlow: { borderRadius: 999, shadowOpacity: 0.6, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  outlineScript: { fontFamily: 'MrsSaintDelafield-Regular', fontSize: 20, lineHeight: 24 },
  outlineCaps: { fontFamily: 'Jost-Light', fontSize: 8, letterSpacing: 2, marginTop: -4 },
  letterHero: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 8 },
  letterMark: { transform: [{ scale: 0.62 }], marginHorizontal: -10 },
  letterName: { fontFamily: 'GildaDisplay-Regular', fontSize: 17, lineHeight: 18 },
  galleryBand: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 3, marginBottom: 4 },
  galleryTitle: { fontFamily: 'GildaDisplay-Regular', fontSize: 8, letterSpacing: 2 },
  galleryNumber: { fontSize: 6, letterSpacing: 1 },
  monogramOverPhoto: { marginTop: -22, transform: [{ scale: 0.8 }] },
  monogramCapital: { fontFamily: 'Italiana_400Regular', fontSize: 50, lineHeight: 56, position: 'absolute', left: 6, top: -4 },
  monogramScript: { fontFamily: 'PinyonScript_400Regular', fontSize: 38, lineHeight: 50, position: 'absolute', left: 26, top: 4 },
  monogramName: { fontFamily: 'TenorSans_400Regular', fontSize: 8, letterSpacing: 1.5 },
  coverMast: { fontFamily: 'Gloock-Regular', fontSize: 26, lineHeight: 30, color: '#FFFFFF', textAlign: 'center' },
  coverIssue: { height: StyleSheet.hairlineWidth * 2, backgroundColor: 'rgba(255,255,255,0.8)' },
  coverItalic: { fontFamily: 'InstrumentSerif-Italic', fontSize: 12, color: '#FFFFFF', marginTop: 10 },
  // The demure set (2026-11-16).
  roundCard: { borderRadius: 10 },
  loungeCaps: { fontFamily: 'LeagueGothic-Regular', fontSize: 15, lineHeight: 20, letterSpacing: 0.4, textAlign: 'center' },
  softCaps: { fontFamily: 'Archivo-ExtraBold', fontSize: 9, lineHeight: 12 },
  hushRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hushLine: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  hushCaps: { fontFamily: 'HankenGrotesk-Medium', fontSize: 6, lineHeight: 9, letterSpacing: 1.6 },
  stripeCaps: { fontFamily: 'Castoro-Regular', fontSize: 9, lineHeight: 13, letterSpacing: 2, textAlign: 'center' },
  bowTitle: { fontFamily: 'SortsMillGoudy-Italic', fontSize: 12, lineHeight: 17 },
  loungePanel: { alignSelf: 'stretch', marginHorizontal: 6, marginTop: 10, flex: 1, borderTopLeftRadius: 10, borderTopRightRadius: 10, overflow: 'hidden', justifyContent: 'flex-end' },
  loungeName: { fontFamily: 'LeagueGothic-Regular', fontSize: 30, lineHeight: 38, textAlign: 'center', marginBottom: -6 },
  softCard: { flexDirection: 'row', alignItems: 'center', gap: 5, width: '86%', borderRadius: 10, padding: 6, overflow: 'hidden' },
  softWave: { position: 'absolute', right: -14, bottom: -14, width: 46, height: 30, borderTopLeftRadius: 30 },
  softLogo: { width: 26, height: 26, borderRadius: 13 },
  softName: { fontFamily: 'Archivo-ExtraBold', fontSize: 11, lineHeight: 14, color: '#16131A', flexShrink: 1 },
  hushBoxes: { flexDirection: 'row', gap: 4, marginTop: 4 },
  hushBox: { width: 18, height: 24, padding: 2 },
  hushBoxPhoto: { flex: 1 },
  hushName: { fontFamily: 'Newsreader-LightItalic', fontSize: 14, lineHeight: 20, color: '#FFFFFF' },
  stripeHero: { alignSelf: 'stretch', alignItems: 'center', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 6, marginTop: 8 },
  stripeLogo: { borderWidth: 1.5, borderStyle: 'dotted', borderColor: '#FFFDF8' },
  stripeName: { fontFamily: 'Castoro-Regular', fontSize: 9, lineHeight: 12, letterSpacing: 2, marginTop: 3 },
  stripeBand: { alignSelf: 'stretch', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 3 },
  stripeBox: { borderWidth: 1, borderRadius: 5 },
  bowWrap: { alignItems: 'center', alignSelf: 'stretch', paddingHorizontal: 14, paddingTop: 8 },
  bowPhoto: { alignSelf: 'stretch', height: 38, borderRadius: 8, overflow: 'hidden' },
  bowRibbon: { position: 'absolute', top: 0, bottom: 0, left: '30%', width: 4 },
  bowKnot: { position: 'absolute', top: 0, left: '30%', marginLeft: 3 },
  bowName: { fontFamily: 'SortsMillGoudy-Italic', fontSize: 13, lineHeight: 18, color: '#FFFFFF' },
  pagesCard: {
    backgroundColor: '#FFFFFF', borderRadius: 1, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(38,32,30,0.3)',
    shadowColor: '#26201E', shadowOpacity: 0.25, shadowRadius: 0, shadowOffset: { width: 2, height: 2 }, overflow: 'visible',
  },
  titlePageName: { fontFamily: 'IMFellEnglish-Regular', fontSize: 15, lineHeight: 20, color: '#FFFFFF', marginTop: 2 },
  titlePageRule: { width: 34, height: 1, marginTop: 2 },
  chapterNumber: { fontFamily: 'IMFellEnglishSC-Regular', fontSize: 6, letterSpacing: 1.5, lineHeight: 8 },
  chapterTitle: { fontFamily: 'IMFellEnglish-Italic', fontSize: 12, lineHeight: 16 },
  // Gazette's front page and headings.
  newsPaper: { backgroundColor: '#EEEBE4', paddingHorizontal: 6, paddingVertical: 4, alignItems: 'center', width: '82%' },
  paperRule: { alignSelf: 'stretch', borderTopWidth: 2, borderBottomWidth: 0.5, borderColor: '#1F1D1A', height: 3 },
  blackletter: { fontFamily: 'UnifrakturMaguntia-Book', fontSize: 12, lineHeight: 17, color: '#1F1D1A' },
  headline: { fontFamily: 'Oswald-Bold', fontSize: 16, lineHeight: 21, color: '#1F1D1A' },
  newsRule: { borderTopWidth: 2, borderBottomWidth: 0.5, paddingVertical: 1 },
  newsTitle: { fontFamily: 'Oswald-Bold', fontSize: 11, lineHeight: 15 },
  embossCaps: { fontFamily: 'GildaDisplay-Regular', fontSize: 12, lineHeight: 16, letterSpacing: 1, textAlign: 'center', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 0.5 },
  raisedCard: {
    backgroundColor: '#FFFFFF', borderRadius: 2, overflow: 'visible',
    shadowColor: '#463428', shadowOpacity: 0.16, shadowRadius: 2, shadowOffset: { width: 1, height: 2 },
  },
  pressName: {
    fontFamily: 'GildaDisplay-Regular', fontSize: 22, lineHeight: 28, letterSpacing: 0,
    textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 1,
  },
  root: { height: 180 },
  // The 2026-11-19 reference-board styles: Poster, Hibiscus, Storefront.
  tape: { position: 'absolute', top: -3, alignSelf: 'center', width: 14, height: 5, backgroundColor: 'rgba(238,232,220,0.9)' },
  pillName: { width: '45%', height: 8, borderRadius: 4 },
  capsName: { width: '40%', height: 5, borderRadius: 1 },
  plate: { width: 12, height: 12, borderRadius: 6 },
  arrowPill: { width: 16, height: 7, borderRadius: 4 },
  archFrame: { padding: 2, borderTopLeftRadius: 99, borderTopRightRadius: 99, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  archFramePhoto: { height: 18, borderTopLeftRadius: 99, borderTopRightRadius: 99 },
  twoTone: { fontFamily: 'LeagueSpartan-ExtraBold', fontSize: 13, lineHeight: 14, letterSpacing: -0.5 },
  enjoyLead: { fontFamily: 'Manrope-Bold', fontSize: 4, letterSpacing: 2 },
  enjoyTitle: { fontFamily: 'Oswald-Bold', fontSize: 13, lineHeight: 17 },
  slantTitle: { fontFamily: 'Archivo-ExtraBold', fontSize: 11, lineHeight: 15, transform: [{ skewX: '-10deg' }] },
  posterCoverHero: { alignSelf: 'stretch', flex: 1, paddingHorizontal: 8, paddingTop: 6 },
  posterCoverPill: { width: 30, height: 6, borderRadius: 3, marginBottom: 3 },
  posterCoverName: { fontFamily: 'LeagueSpartan-ExtraBold', fontSize: 15, lineHeight: 16, letterSpacing: -0.6 },
  echoHero: { alignSelf: 'stretch', flex: 1, overflow: 'hidden', justifyContent: 'center' },
  echoRow: { fontFamily: 'Oswald-Bold', fontSize: 16, lineHeight: 18, marginLeft: -6 },
  echoPhoto: { position: 'absolute', right: 8, top: 10, width: 40, height: 54, borderRadius: 7 },
  echoPanel: { position: 'absolute', left: 8, bottom: 8, width: 58, borderRadius: 7, paddingHorizontal: 5, paddingVertical: 4 },
  echoName: { fontFamily: 'Oswald-Bold', fontSize: 12, lineHeight: 15 },
  storeHero: { alignSelf: 'stretch', flex: 1 },
  storePhoto: { flex: 1, alignItems: 'center', paddingTop: 3 },
  storeBand: { height: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { height: 76, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, paddingHorizontal: 9, paddingTop: 7, gap: 5 },
  // Over a background photo the sheet is inset, as on the profile.
  backgroundPhoto: { opacity: 0.88 },
  floatingBody: { marginHorizontal: 5, borderTopLeftRadius: 10, borderTopRightRadius: 10, overflow: 'hidden' },
  divider: { alignSelf: 'center' },
  dividerLine: { width: 30, height: 1 },
  dividerGlyph: { fontSize: 5, lineHeight: 7, letterSpacing: 1 },
  dividerDots: { flexDirection: 'row', gap: 3 },
  dividerDot: { width: 2, height: 2, borderRadius: 1 },
  photoRow: { flexDirection: 'row', gap: 4, justifyContent: 'space-between' },
  archPhoto: { flex: 1, height: 26, borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  polaroidPrint: { flex: 1, backgroundColor: '#FFFFFF', padding: 2, paddingBottom: 5, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 1.5, shadowOffset: { width: 0, height: 1 } },
  polaroidPrintPhoto: { height: 16 },
  featureBig: { flex: 2, height: 30 },
  featureSide: { flex: 1, gap: 2 },
  featureSmall: { flex: 1 },
  swipeRow: { justifyContent: 'flex-start', overflow: 'hidden' },
  swipePhoto: { width: 26, height: 32, borderRadius: 3 },
  masonryPhoto: { flex: 1, height: 18, borderRadius: 4 },
  masonryTall: { height: 26 },
  layoutCard: { height: undefined, paddingVertical: 4, gap: 3, justifyContent: 'flex-start' },
  tileRow: { flexDirection: 'row', justifyContent: 'space-between' },
  tileCard: { width: '48%', paddingHorizontal: 4 },
  tilePhoto: { height: 16, borderRadius: 5 },
  photoCardPhoto: { height: 12, borderRadius: 3 },
  menuLine: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  menuName: { width: '40%' },
  menuLeader: { flex: 1, borderBottomWidth: 1, borderStyle: 'dotted', marginTop: 2 },
  menuPrice: { width: 10 },
  pinnedBar: {
    position: 'absolute', left: 6, right: 6, bottom: 6, height: 16, borderRadius: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 7, paddingRight: 2,
    shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
  },
  pinnedBarSquare: { borderRadius: 2 },
  pinnedBarText: { width: '45%' },
  pinnedBarButton: { width: 22, height: 12, borderRadius: 6 },
  logo: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  logoNoRim: { borderWidth: 0 },
  logoArch: { borderRadius: 3, borderTopLeftRadius: 15, borderTopRightRadius: 15, height: 34 },
  polaroid: { backgroundColor: '#FFFFFF', padding: 3, paddingBottom: 9, transform: [{ rotate: '-4deg' }] },
  polaroidPhoto: { width: 28, height: 28 },
  doubleRing: { padding: 3, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' },
  glossRing: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  mastName: { fontFamily: 'Prata-Regular', fontSize: 15, color: '#FFFFFF', marginBottom: 2 },
  sideRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10 },
  smallLogo: { transform: [{ scale: 0.75 }] },
  logoRounded: { borderRadius: 8 },
  logoSharp: { borderRadius: 1 },
  appRow: { alignSelf: 'stretch' },
  appName: { fontFamily: 'Manrope-Bold', fontSize: 12, color: '#FFFFFF' },
  appBold: { fontFamily: 'Manrope-Bold', fontSize: 11 },
  gridNumber: { fontFamily: 'Manrope-Bold', fontSize: 7 },
  gridHero: { alignSelf: 'stretch', marginHorizontal: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' },
  gridHeroTop: { paddingHorizontal: 4, paddingVertical: 3 },
  gridHeroFoot: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 6, paddingVertical: 4 },
  slateHero: { alignSelf: 'stretch', paddingHorizontal: 12, paddingTop: 10 },
  slateHeroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slateHeroName: { fontFamily: 'Manrope-Bold', fontSize: 16, lineHeight: 20 },
  slateHeroRule: { height: 2, borderRadius: 1, marginTop: 7, marginBottom: 5 },
  haloHero: { alignItems: 'center', gap: 3 },
  haloHeroRing: { width: 39, height: 39, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  haloHeroName: { fontFamily: 'Manrope-Bold', fontSize: 10, lineHeight: 14 },
  groupedCard: { borderRadius: 7 },
  gridCard: { borderRadius: 0, borderWidth: 1 },
  sideLines: { flex: 1, gap: 4, alignItems: 'center' },
  sideName: { fontFamily: 'Prata-Regular', fontSize: 12, color: '#FFFFFF' },
  heroBar: { height: 4, width: '90%', borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.7)' },
  heroBarShort: { width: '60%' },
  // Retreat
  archWindowHero: { alignItems: 'center', gap: 3 },
  archWindow: { width: 34, height: 44, borderTopLeftRadius: 17, borderTopRightRadius: 17, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  archWindowName: { fontFamily: 'Marcellus-Regular', fontSize: 11, lineHeight: 15, color: '#FFFFFF' },
  // Riviera
  colourBlock: { alignSelf: 'stretch', flex: 1, justifyContent: 'flex-end', paddingLeft: 10, paddingBottom: 12 },
  colourBlockName: { fontFamily: 'Fraunces-SoftBlackItalic', fontSize: 17, lineHeight: 23 },
  colourBlockLogo: { position: 'absolute', right: 6, bottom: -6, transform: [{ scale: 0.75 }] },
  // Posy
  splitHero: { alignSelf: 'stretch', flex: 1, flexDirection: 'row' },
  splitPhoto: { flex: 1, borderBottomRightRadius: 10 },
  splitSide: { flex: 1, alignItems: 'flex-start', justifyContent: 'flex-end', paddingLeft: 6, paddingBottom: 8, gap: 2 },
  splitName: { fontFamily: 'YoungSerif-Regular', fontSize: 11, lineHeight: 15, color: '#FFFFFF' },
  // The styles built from Custom's parts.
  customCaps: { fontSize: 8, lineHeight: 11, letterSpacing: 1.6, textAlign: 'center' },
  customTitle: { fontSize: 12, lineHeight: 16 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  customNumber: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 8 },
  customBar: { width: 14, height: 2, borderRadius: 1, marginTop: 2 },
  spaName: { fontFamily: 'TenorSans_400Regular', fontSize: 9, letterSpacing: 2, color: '#FFFFFF', marginBottom: 3 },
  posterName: { fontFamily: 'Prata-Regular', fontSize: 14, color: '#FFFFFF', marginTop: 2 },
  coverName: { fontFamily: 'Syne_700Bold', fontSize: 22, color: '#FFFFFF', letterSpacing: -0.5 },
  coverLogo: { alignSelf: 'flex-end', width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: '#FFFFFF', marginRight: 8, marginBottom: -2 },
  pillRow: { flexDirection: 'row', gap: 4, marginTop: 3 },
  pill: { width: 24, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' },
  plain: { fontFamily: 'BakbakOne-Regular', fontSize: 11 },
  bigLower: { fontFamily: 'Syne_700Bold', fontSize: 17, letterSpacing: -0.5, lineHeight: 22 },
  pair: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 2 },
  pairLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  script: { fontFamily: 'PinyonScript_400Regular', fontSize: 15, lineHeight: 22 },
  serif: { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 12, lineHeight: 16 },
  caps: { fontFamily: 'BebasNeue_400Regular', fontSize: 15, lineHeight: 20 },
  capsScript: { fontFamily: 'Sacramento_400Regular', fontSize: 16, lineHeight: 24 },
  spaced: { fontFamily: 'TenorSans_400Regular', fontSize: 7, letterSpacing: 2.2, textAlign: 'center', marginTop: 2 },
  bubbly: { fontFamily: 'Shrikhand_400Regular', fontSize: 13, textAlign: 'center' },
  legendBox: { borderWidth: 1, marginTop: 8, paddingHorizontal: 6, paddingTop: 10, paddingBottom: 8 },
  legend: {
    position: 'absolute', top: -8, alignSelf: 'center', fontFamily: 'Limelight_400Regular',
    fontSize: 10, paddingHorizontal: 4,
  },
  scriptLegend: { fontFamily: 'GreatVibes_400Regular', fontSize: 15, lineHeight: 18, top: -10 },
  card: { height: 22, borderRadius: 8, justifyContent: 'center', paddingHorizontal: 6, overflow: 'hidden' },
  frosted: { backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(60,40,40,0.14)' },
  cardNone: { borderRadius: 0, borderBottomWidth: 1, height: 18 },
  paper: {
    backgroundColor: '#FFFFFF', borderRadius: 6,
    shadowColor: '#26201E', shadowOpacity: 0.18, shadowRadius: 3, shadowOffset: { width: 0, height: 2 },
    overflow: 'visible',
  },
  shine: { position: 'absolute', top: 2, left: 6, right: 6, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.7)' },
  bar: { height: 4, borderRadius: 2, width: '70%' },
  barShort: { width: '45%', marginTop: 4 },
  logoTilted: { borderRadius: 6, transform: [{ rotate: '6deg' }] },
  ring: { padding: 2, borderRadius: 20, borderWidth: 1.5 },
  matFrame: { backgroundColor: '#1F1F1F', padding: 2 },
  matPhoto: { width: 30, height: 30, borderWidth: 4, borderColor: '#FBFAF7' },
  sideLinesLeft: { flex: 1, gap: 1 },
  edLight: { fontFamily: 'LeagueSpartan-Light', fontSize: 15, color: '#FFFFFF', lineHeight: 20 },
  edBold: { fontFamily: 'LeagueSpartan-ExtraBold', fontSize: 15, color: '#FFFFFF', lineHeight: 20 },
  duetScript: { fontFamily: 'MsMadi-Regular', fontSize: 20, lineHeight: 29, flexShrink: 1, paddingHorizontal: 4 },
  groovyName: { fontFamily: 'Fraunces-SoftBlackItalic', fontSize: 18, color: '#1E2A4A' },
  seal: { padding: 5, borderRadius: 30, borderWidth: 2, borderStyle: 'dotted', borderColor: 'rgba(255,255,255,0.9)' },
  welcome: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFF', borderRadius: 10,
    borderWidth: 1, borderColor: '#1F1A1C', paddingHorizontal: 7, paddingVertical: 6, width: 92,
  },
  welcomeLogo: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, backgroundColor: '#EEE' },
  badge: {
    borderRadius: 100, borderWidth: 1.5, borderColor: '#1E2A4A', paddingHorizontal: 12, paddingVertical: 3,
    transform: [{ rotate: '-4deg' }],
  },
  labelHero: { borderWidth: 1, paddingHorizontal: 10, paddingVertical: 5, marginTop: 4 },
  labelHeroInner: { position: 'absolute', top: 2, left: 2, right: 2, bottom: 2, borderWidth: 0.5 },
  tagName: { fontFamily: 'MarcellusSC-Regular', fontSize: 11, lineHeight: 15, letterSpacing: 2 },
  galleryName: { fontFamily: 'InstrumentSerif-Regular', fontSize: 20, lineHeight: 26, color: '#FFFFFF', flex: 1 },
  dotLight: { fontFamily: 'LeagueSpartan-Light', fontSize: 12 },
  dotBold: { fontFamily: 'LeagueSpartan-ExtraBold' },
  stack: { alignItems: 'center' },
  italic: { fontFamily: 'LibreBaskerville-Italic', fontSize: 11, lineHeight: 15 },
  cinzel: { fontFamily: 'Cinzel-Bold', fontSize: 9, letterSpacing: 2 },
  vibes: { fontFamily: 'MsMadi-Regular', fontSize: 18, lineHeight: 27, paddingHorizontal: 4 },
  montserrat: { fontFamily: 'Montserrat-ExtraBold', fontSize: 9, marginTop: -8 },
  groovy: { fontFamily: 'Fraunces-SoftBlackItalic', fontSize: 14 },
  serifTitle: { fontFamily: 'InstrumentSerif-Regular', fontSize: 13, lineHeight: 17 },
  labelCaps: { fontFamily: 'MarcellusSC-Regular', fontSize: 8, letterSpacing: 2, textAlign: 'center' },
  quietCaps: { fontFamily: 'JosefinSans_600SemiBold', fontSize: 8, letterSpacing: 2 },
  engravedCaps: { fontFamily: 'Forum-Regular', fontSize: 9, lineHeight: 12, letterSpacing: 2, textAlign: 'center' },
  clippedCard: { borderRadius: 1 },
  callingCard: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 6, paddingTop: 8, paddingBottom: 5, borderRadius: 1, transform: [{ rotate: '-2deg' }],
  },
  callingClip: {
    position: 'absolute', top: -5, alignSelf: 'center', left: '40%', width: 22, height: 7,
    borderRadius: 2,
  },
  callingName: { fontFamily: 'MonsieurLaDoulaise-Regular', fontSize: 15, lineHeight: 24, paddingHorizontal: 4, flexShrink: 1 },
  quietName: { fontFamily: 'JosefinSans_600SemiBold', fontSize: 11, letterSpacing: 2, color: '#2C3527' },
  sheerCaps: { fontFamily: 'Bellefair-Regular', fontSize: 9, lineHeight: 12, letterSpacing: 2, textAlign: 'center' },
  sheerCard: { borderRadius: 0, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.06)' },
  veil: { alignSelf: 'stretch', flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  // The profile's see-through glass (veilPageTheme's sheetFill), inset so the
  // veiled photo shows down its sides, edged in a hairline.
  // Sheer Floating/Boxed: no glass, just the veil.
  veilBare: { marginHorizontal: 5 },
  veilGlass: {
    marginHorizontal: 5, backgroundColor: 'rgba(18,14,14,0.42)',
    borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, borderColor: 'rgba(255,255,255,0.3)',
    borderTopLeftRadius: 6, borderTopRightRadius: 6,
  },
  veilOval: { width: 24, height: 32, borderRadius: 12, borderWidth: 1, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  veilLogo: { width: 16, height: 16, borderRadius: 8 },
  veilName: { fontFamily: 'Bellefair-Regular', fontSize: 10, lineHeight: 13, letterSpacing: 1.5, color: '#FFFFFF' },
  hard: {
    backgroundColor: '#FFFFFF', borderColor: '#1F1A1C', overflow: 'visible',
    shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0,
  },
  indexRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  indexNumber: { fontFamily: 'Gloock-Regular', fontSize: 8 },
  indexTitle: { fontFamily: 'Gloock-Regular', fontSize: 13 },
  topRuleCard: { backgroundColor: '#FFFFFF', borderRadius: 0, borderTopWidth: 2, borderTopColor: '#1F1A1C' },
  labelCard: { backgroundColor: '#FFFFFF', borderRadius: 0, borderWidth: 1, borderColor: '#2C3527' },
  productCard: { backgroundColor: '#FFFFFF', borderRadius: 3, borderWidth: 1, borderColor: 'rgba(42,10,16,0.14)' },
  shopSerif: { fontFamily: 'DMSerifDisplay-Regular', fontSize: 13, lineHeight: 18 },
  neonScript: { fontFamily: 'MsMadi-Regular', fontSize: 20, lineHeight: 26 },
  neonWall: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  neonName: { fontFamily: 'MsMadi-Regular', fontSize: 30, lineHeight: 40, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 },
  neonTube: { width: 40, height: 1.5, borderRadius: 1 },
  captionRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  captionCaps: { fontFamily: 'Jost-Light', fontSize: 6, letterSpacing: 1.6 },
  captionRule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  collageHero: { flex: 1, alignSelf: 'stretch' },
  collagePrint: { position: 'absolute', backgroundColor: '#FFFFFF', padding: 2, paddingBottom: 6, shadowColor: '#3C2819', shadowOpacity: 0.18, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  collagePhoto: { flex: 1 },
  collageRound: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', padding: 2 },
  collageRoundPhoto: { flex: 1, borderRadius: 11 },
  collageName: { position: 'absolute', left: 6, right: 6, bottom: 2, fontFamily: 'Jost-Light', fontSize: 24, letterSpacing: -0.5 },
  pourSerif: { fontFamily: 'InstrumentSerif-Regular', fontSize: 12 },
  pourBand: { borderRadius: 0, borderTopLeftRadius: 9, borderTopRightRadius: 9, marginHorizontal: -8, paddingHorizontal: 14, marginBottom: -4 },
  pourHero: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 2 },
  pourPhoto: { width: 30, height: 30, borderRadius: 15 },
  pourName: { fontFamily: 'InstrumentSerif-Italic', fontSize: 17 },
  pillMarkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pillMark: { width: 9, height: 4, borderRadius: 999 },
  pillMarkTitle: { fontFamily: 'Figtree-SemiBold', fontSize: 9 },
  capsuleCard: { borderRadius: 999 },
  capsuleHero: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 7, paddingHorizontal: 10, paddingBottom: 8 },
  capsulePhoto: { width: 31, height: 54, borderRadius: 999 },
  capsuleSide: { flex: 1, gap: 3, alignItems: 'flex-start' },
  capsuleNameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  capsuleName: { fontFamily: 'LeagueSpartan-Light', fontSize: 13 },
  capsuleChips: { flexDirection: 'row', gap: 3 },
  capsuleChip: { width: 16, height: 6, borderRadius: 999 },
  // Studio's bar, photo and headings.
  studioWrap: { alignSelf: 'stretch', flex: 1, marginHorizontal: 8 },
  studioBar: { height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  studioLogo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 18, alignItems: 'center', justifyContent: 'center' },
  studioWordmark: { fontFamily: 'YoungSerif-Regular', fontSize: 11, lineHeight: 15 },
  studioPhoto: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 6 },
  studioHeadline: { fontFamily: 'LilitaOne-Regular', fontSize: 11, lineHeight: 17 },
  studioScript: { fontFamily: 'Ephesis-Regular', fontSize: 11 },
  studioTab: { width: 22, height: 5, marginLeft: 6 },
  chunkyCaps: { fontFamily: 'YoungSerif-Regular', fontSize: 12, lineHeight: 21, textAlign: 'center' },
  chunkyScript: { fontFamily: 'Ephesis-Regular', fontSize: 14 },
  productWrap: { alignSelf: 'stretch', flex: 1 },
  productPhoto: { flex: 1, minHeight: 30, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, borderTopLeftRadius: 6, borderTopRightRadius: 6, overflow: 'hidden' },
  productPanel: { paddingHorizontal: 8, paddingVertical: 5, gap: 4, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  productTitle: { fontFamily: 'DMSerifDisplay-Regular', fontSize: 12, lineHeight: 15 },
  pinHero: { alignSelf: 'stretch', flex: 1, paddingHorizontal: 6, paddingTop: 5 },
  pinBoard: { flexDirection: 'row', alignItems: 'flex-start', gap: 3, height: 44 },
  pin: { flex: 1, height: 44, borderRadius: 6 },
  pinIdentity: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  pinLogo: { transform: [{ scale: 0.6 }], marginHorizontal: -6, marginVertical: -6 },
  pinName: { fontFamily: 'Manrope-Bold', fontSize: 11, flex: 1 },
  blockHero: { alignSelf: 'stretch', flex: 1 },
  blockPhotos: { flexDirection: 'row', height: 48 },
  blockPhoto: { flex: 1, backgroundColor: 'rgba(255,255,255,0.55)' },
  blockPhotoMid: { backgroundColor: 'rgba(255,255,255,0.75)' },
  blockBox: { marginTop: -12, marginRight: 22, paddingHorizontal: 8, paddingVertical: 4 },
  blockName: { fontFamily: 'Anton-Regular', fontSize: 16, color: '#FFFFFF' },
  condensed: { fontFamily: 'Anton-Regular', fontSize: 15 },
  blockCard: { backgroundColor: '#FFFFFF', borderRadius: 0, borderWidth: 1.5, borderColor: '#111111' },
  signedRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  signedName: { flexShrink: 1, fontFamily: 'MrsSaintDelafield-Regular', fontSize: 22, color: '#FFFFFF' },
  quietBand: { alignSelf: 'stretch', backgroundColor: '#FBFCF8', paddingVertical: 6, paddingHorizontal: 10, marginTop: 30 },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 26, borderTopLeftRadius: 30, borderTopRightRadius: 10 },
});
