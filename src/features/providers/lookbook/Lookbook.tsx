/**
 * Branding → Get ideas: every template (page style), and each one shown a
 * few ways, so a provider sees how much of a style is theirs to change
 * (owner, 2026-12-30: "the templates with different ways of how it could
 * look"). The ways are pages drawn by the same ProfileStylePreview as
 * Branding's own Preview, so a way can't look one way here and another once
 * taken. "Use this look" hands the look back to Branding, which applies it
 * unsaved.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions, type ListRenderItemInfo, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MiniProfile } from '../PageStylePicker';
import { ProfileStylePreview } from '../ProfileStylePreview';
import type { PageStyle } from '../../../constants/pageStyles';
import type { BrandingPreviewPalette } from '../BrandingPreviewFrame';
import { logoFor } from './lookbookLogos';
import { closeUpsFor, cutoutFor } from './lookbookCloseUps';
import { SAMPLE_OPENING_HOURS, sampleDetails, samplePortfolio, samplePreviewContent, type LookbookSample } from './lookbookSamples';
import {
  LOOKBOOK_TEMPLATES,
  comesInColours,
  lookThemeKey,
  styleVariations,
  type LookbookLook,
  type LookbookVariation,
} from './lookbookVariations';

// MiniProfile draws at 116 × 180; the grid shows it scaled to the column.
const MINI_WIDTH = 116;
const MINI_HEIGHT = 180;
const GRID_PAD = 16;
const GRID_GAP = 12;
const USE_BAR_HEIGHT = 100;
/** How many ways either side of the one on screen are drawn. */
const WAYS_DRAWN_AROUND = 1;

interface LookbookProps {
  visible: boolean;
  onClose: () => void;
  /** The made-up artist the pages show: the provider's own trade's. */
  sample: LookbookSample;
  onUseLook: (look: LookbookLook, label: string) => void;
  palette: BrandingPreviewPalette;
}

export function Lookbook({ visible, onClose, sample, onUseLook, palette }: LookbookProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {/* A Modal is its own native surface, so it needs its own safe-area provider. */}
      <SafeAreaProvider>
        <LookbookBody onClose={onClose} sample={sample} onUseLook={onUseLook} palette={palette} />
      </SafeAreaProvider>
    </Modal>
  );
}

function LookbookBody({ onClose, sample, onUseLook, palette: P }: Omit<LookbookProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState<PageStyle | null>(null);
  const columnWidth = (width - GRID_PAD * 2 - GRID_GAP) / 2;

  const renderTemplate = useCallback(({ item, index }: ListRenderItemInfo<PageStyle>) => (
    <TemplateCard
      style={item}
      index={index}
      width={columnWidth}
      palette={P}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        setOpen(item);
      }}
    />
  ), [columnWidth, P]);

  // The opened style sits over the list rather than replacing it, so the list
  // keeps its place and Back lands where the provider left it.
  return (
    <View style={[styles.root, { backgroundColor: P.bg }]}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <FlatList
          data={LOOKBOOK_TEMPLATES}
          keyExtractor={s => s.key}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 24 }]}
          initialNumToRender={6}
          windowSize={5}
          renderItem={renderTemplate}
          ListHeaderComponent={(
            <View style={styles.header}>
              <TouchableOpacity onPress={onClose} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
                <Ionicons name="close" size={24} color={P.text} />
              </TouchableOpacity>
              <Text style={[styles.title, { color: P.text }]}>Get ideas</Text>
              <Text style={[styles.sub, { color: P.sub }]}>
                Every style, shown a few different ways. Open one and swipe to see what you can change, then take the one you like.
              </Text>
            </View>
          )}
        />
      </View>
      {open && (
        <View style={StyleSheet.absoluteFill}>
          <TemplateWays style={open} sample={sample} palette={P} onBack={() => setOpen(null)} onUse={onUseLook} />
        </View>
      )}
    </View>
  );
}

function TemplateCard({ style, index, width, palette: P, onPress }: { style: PageStyle; index: number; width: number; palette: BrandingPreviewPalette; onPress: () => void }) {
  const colours = comesInColours(style, index);
  const ways = useMemo(() => styleVariations(style).length, [style]);
  const scale = width / MINI_WIDTH;
  const height = MINI_HEIGHT * scale;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[styles.card, { width }]}
      accessibilityRole="button"
      accessibilityLabel={`${style.name}, ${ways} ways`}
    >
      <View style={[styles.thumb, { width, height, borderColor: P.border }]}>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: MINI_WIDTH,
            height: MINI_HEIGHT,
            left: (width - MINI_WIDTH) / 2,
            top: (height - MINI_HEIGHT) / 2,
            transform: [{ scale }],
          }}
        >
          <MiniProfile
            style={style}
            gradient={[colours.backdrop, colours.sheet]}
            accent={colours.accent}
            sheet={colours.sheet}
            cardColour={colours.card}
            backgroundImage={null}
          />
        </View>
      </View>
      <Text style={[styles.cardName, { color: P.text }]} numberOfLines={1}>{style.name}</Text>
      <Text style={[styles.cardMeta, { color: P.sub }]} numberOfLines={1}>{`${ways} ways`}</Text>
    </TouchableOpacity>
  );
}

function TemplateWays({ style, sample, palette: P, onBack, onUse }: {
  style: PageStyle;
  sample: LookbookSample;
  palette: BrandingPreviewPalette;
  onBack: () => void;
  onUse: (look: LookbookLook, label: string) => void;
}) {
  const insets = useSafeAreaInsets();
  // The ways fill the screen: each page is given its height outright, so its
  // own scroll view scrolls rather than growing to its whole length.
  const { width, height } = useWindowDimensions();
  const ways = useMemo(() => styleVariations(style), [style]);
  const [at, setAt] = useState(0);
  const current = ways[at] ?? ways[0]!;
  const labels = useMemo(() => [sample.kicker, sample.location], [sample.kicker, sample.location]);

  // Which way is on screen, read as the pages slide, so its neighbours are
  // already drawn by the time one comes into view.
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    setAt(Math.min(Math.max(index, 0), ways.length - 1));
  }, [width, ways.length]);

  return (
    <View style={[styles.root, { backgroundColor: P.bg }]}>
      {/* A plain ScrollView, not a FlatList: a sideways list inside another
          sideways list is drawn as a plain View by React Native, so every
          page's own swiping rows (Maison's looks and menu cards, Tonal's
          looks and services) stacked down the side as a column (owner,
          2026-12-31: "portfolio in some designs should be horizontal not
          vertical down the side"). Only the ways beside the one on screen
          are drawn, as the list's window did. */}
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={64}
      >
        {ways.map((item, index) => (
          <View key={item.id} style={{ width, height }}>
            {Math.abs(index - at) <= WAYS_DRAWN_AROUND ? (
              <WayPage way={item} sample={sample} labels={labels} bottomRoom={USE_BAR_HEIGHT + insets.bottom} />
            ) : null}
          </View>
        ))}
      </ScrollView>
      <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <TouchableOpacity onPress={onBack} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Back to the styles" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.example}>
          <Text style={styles.exampleText}>Example</Text>
        </View>
        <View style={styles.dots}>
          {ways.map((w, i) => (
            <View key={w.id} style={[styles.dot, i === at && styles.dotOn]} />
          ))}
        </View>
      </View>
      <View style={[styles.useBar, { paddingBottom: insets.bottom + 12, backgroundColor: P.surface, borderTopColor: P.border }]}>
        <View style={styles.useBarWords}>
          <Text style={[styles.useBarOverline, { color: P.sub }]} numberOfLines={1}>{`${style.name} · ${at + 1} of ${ways.length}`}</Text>
          <Text style={[styles.useBarLabel, { color: P.text }]} numberOfLines={1}>{current.label}</Text>
          <Text style={[styles.useBarDetail, { color: P.sub }]} numberOfLines={2}>{current.detail}</Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onUse(current.look, current.asItComes ? style.name : `${style.name}, ${current.label}`);
          }}
          activeOpacity={0.85}
          accessibilityRole="button"
          style={[styles.useButton, { backgroundColor: P.text }]}
        >
          <Text style={[styles.useButtonText, { color: P.bg }]}>Use this look</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** One way of a template, as a whole page. */
const WayPage = React.memo(function WayPage({ way, sample, labels, bottomRoom }: {
  way: LookbookVariation;
  sample: LookbookSample;
  labels: readonly string[];
  bottomRoom: number;
}) {
  const { look } = way;
  // Close-ups of eyes and lips, at the top, in the work and on the menu, so
  // the page reads as somebody's rather than empty shapes.
  const photoUris = useMemo(
    () => closeUpsFor(way.photoSeed).map(p => Image.resolveAssetSource(p.source)?.uri).filter((u): u is string => !!u),
    [way.photoSeed],
  );
  const portfolio = useMemo(() => samplePortfolio(photoUris), [photoUris]);
  // With photos at the top switched off, the top is drawn without them, as
  // on the profile (heroPhotosForPage); the work and menu keep theirs.
  const topPhotoUris = useMemo(() => (look.topPhotos ? photoUris : []), [look.topPhotos, photoUris]);
  const cutoutUri = useMemo(
    () => (way.showsCutout ? Image.resolveAssetSource(cutoutFor(way.photoSeed).source)?.uri ?? null : null),
    [way.showsCutout, way.photoSeed],
  );
  const content = useMemo(() => samplePreviewContent(sample, photoUris), [sample, photoUris]);
  const details = useMemo(() => sampleDetails(sample), [sample]);
  const themeKey = useMemo(() => lookThemeKey(look), [look]);
  const gradient = useMemo(() => [look.colours.backdrop, look.colours.sheet] as const, [look.colours.backdrop, look.colours.sheet]);
  const backgroundImage = useMemo(() => (look.background ? Image.resolveAssetSource(look.background.source)?.uri ?? null : null), [look.background]);
  // The example's own logo, the badge that suits this way's colours.
  const logoUri = useMemo(() => Image.resolveAssetSource(logoFor(look.colours.backdrop).source)?.uri ?? null, [look.colours.backdrop]);
  return (
    <ProfileStylePreview
      themeKey={themeKey}
      gradient={gradient}
      accent={look.colours.accent}
      backgroundImage={backgroundImage}
      brandFont={look.brandFont}
      name={sample.name}
      logoUri={logoUri}
      logoFraming={null}
      metaLabels={labels}
      pillLabels={labels}
      kicker={sample.kicker}
      location={sample.location}
      content={content}
      photoUris={topPhotoUris}
      portfolio={portfolio}
      cutoutUri={cutoutUri}
      details={details}
      openingHours={SAMPLE_OPENING_HOURS}
      reviews={sample.reviews}
      rating={sample.rating}
      sectionOrder={look.sectionOrder}
      pinnedBarBottom={bottomRoom + 8}
    >
      <View style={{ height: bottomRoom + 16 }} />
    </ProfileStylePreview>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingTop: 8, paddingBottom: 14 },
  close: { alignSelf: 'flex-start', padding: 4, marginLeft: -4, marginBottom: 6 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 28 },
  sub: { fontSize: 14, lineHeight: 19, marginTop: 4 },
  grid: { paddingHorizontal: GRID_PAD },
  gridRow: { justifyContent: 'space-between' },
  card: { marginBottom: 18 },
  thumb: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  cardName: { fontFamily: 'BakbakOne-Regular', fontSize: 15, marginTop: 8 },
  cardMeta: { fontSize: 12, marginTop: 2 },
  topBar: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center' },
  back: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row', gap: 5, marginLeft: 8, paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.45)',
  },
  example: {
    marginLeft: 10, paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.45)',
  },
  exampleText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.45)' },
  dotOn: { backgroundColor: '#FFFFFF' },
  useBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: USE_BAR_HEIGHT,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: GRID_PAD, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  useBarWords: { flex: 1, marginRight: 12 },
  useBarOverline: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  useBarLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 17, marginTop: 2 },
  useBarDetail: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  useButton: { borderRadius: 22, paddingHorizontal: 20, height: 44, alignItems: 'center', justifyContent: 'center' },
  useButtonText: { fontSize: 15, fontWeight: '700' },
});
