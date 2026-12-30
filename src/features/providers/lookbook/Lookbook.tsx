/**
 * Branding → Get ideas (owner's pick B, 2026-12-30): a lookbook of example
 * pages made with CERVICED's page styles, filtered by trade. Tapping one opens
 * the whole page, drawn by the same ProfileStylePreview as Branding's own
 * Preview, so an example can't look one way here and another once taken.
 * "Use this look" hands the look back to Branding, which applies it unsaved.
 */
import React, { useMemo, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MiniProfile } from '../PageStylePicker';
import { ProfileStylePreview } from '../ProfileStylePreview';
import { getPageStyle } from '../../../constants/pageStyles';
import { encodeCustomTheme, encodeThemeKey } from '../../../constants/providerThemes';
import type { BrandingPreviewPalette } from '../BrandingPreviewFrame';
import {
  LOOKBOOK_TRADES,
  LOOKBOOK_TRADE_LABEL,
  examplePreviewContent,
  examplesFor,
  type LookbookExample,
  type LookbookTrade,
} from './lookbookExamples';

// MiniProfile draws at 116 × 180; the grid shows it scaled to the column.
const MINI_WIDTH = 116;
const MINI_HEIGHT = 180;
const GRID_PAD = 16;
const GRID_GAP = 12;
const USE_BAR_HEIGHT = 76;

/** The profile_theme an example's page is drawn with. */
export function exampleThemeKey(example: LookbookExample): string {
  const { colours, pageStyle, nameCase } = example.look;
  return encodeThemeKey(
    encodeCustomTheme(colours.backdrop, colours.card, colours.accent),
    colours.sheet,
    undefined,
    undefined,
    pageStyle,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    nameCase,
  );
}

interface LookbookProps {
  visible: boolean;
  onClose: () => void;
  /** The trade it opens on: the provider's own, or null for All. */
  initialTrade: LookbookTrade | null;
  onUseLook: (example: LookbookExample) => void;
  palette: BrandingPreviewPalette;
}

export function Lookbook({ visible, onClose, initialTrade, onUseLook, palette }: LookbookProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {/* A Modal is its own native surface, so it needs its own safe-area provider. */}
      <SafeAreaProvider>
        <LookbookBody onClose={onClose} initialTrade={initialTrade} onUseLook={onUseLook} palette={palette} />
      </SafeAreaProvider>
    </Modal>
  );
}

function LookbookBody({ onClose, initialTrade, onUseLook, palette: P }: Omit<LookbookProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [trade, setTrade] = useState<LookbookTrade | null>(initialTrade);
  const [open, setOpen] = useState<LookbookExample | null>(null);

  // Two columns, filled alternately so the board reads left-right, top-down.
  const columns = useMemo(() => {
    const shown = examplesFor(trade);
    return [shown.filter((_, i) => i % 2 === 0), shown.filter((_, i) => i % 2 === 1)] as const;
  }, [trade]);
  const columnWidth = (width - GRID_PAD * 2 - GRID_GAP) / 2;

  if (open) {
    return (
      <ExamplePage
        example={open}
        palette={P}
        onBack={() => setOpen(null)}
        onUse={() => onUseLook(open)}
      />
    );
  }

  const chips: ReadonlyArray<{ key: LookbookTrade | null; label: string }> = [
    { key: null, label: 'All' },
    ...LOOKBOOK_TRADES.map(t => ({ key: t, label: LOOKBOOK_TRADE_LABEL[t] })),
  ];

  return (
    <View style={[styles.root, { backgroundColor: P.bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Ionicons name="close" size={24} color={P.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: P.text }]}>Get ideas</Text>
        <Text style={[styles.sub, { color: P.sub }]}>
          Example pages made with CERVICED styles. Take a look you like and your own photos and words go in it.
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
        {chips.map(c => {
          const on = c.key === trade;
          return (
            <TouchableOpacity
              key={c.label}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setTrade(c.key);
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[styles.chip, { borderColor: on ? P.text : P.border, backgroundColor: on ? P.text : P.card }]}
            >
              <Text style={[styles.chipText, { color: on ? P.bg : P.text }]}>{c.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <ScrollView contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 24 }]}>
        {columns.map((column, ci) => (
          <View key={ci} style={{ width: columnWidth }}>
            {column.map(example => (
              <ExampleCard
                key={example.id}
                example={example}
                width={columnWidth}
                palette={P}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setOpen(example);
                }}
              />
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function ExampleCard({ example, width, palette: P, onPress }: { example: LookbookExample; width: number; palette: BrandingPreviewPalette; onPress: () => void }) {
  const style = getPageStyle(example.look.pageStyle);
  const { colours } = example.look;
  const scale = width / MINI_WIDTH;
  const height = MINI_HEIGHT * scale;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Example page: ${example.name}, ${LOOKBOOK_TRADE_LABEL[example.trade]}, ${style.name} style`}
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
        <View style={styles.exampleTag}>
          <Text style={styles.exampleTagText}>Example</Text>
        </View>
      </View>
      <Text style={[styles.cardName, { color: P.text }]} numberOfLines={1}>{example.name}</Text>
      <Text style={[styles.cardMeta, { color: P.sub }]} numberOfLines={1}>
        {LOOKBOOK_TRADE_LABEL[example.trade]} · {style.name}
      </Text>
    </TouchableOpacity>
  );
}

function ExamplePage({ example, palette: P, onBack, onUse }: { example: LookbookExample; palette: BrandingPreviewPalette; onBack: () => void; onUse: () => void }) {
  const insets = useSafeAreaInsets();
  const style = getPageStyle(example.look.pageStyle);
  const { colours } = example.look;
  const themeKey = useMemo(() => exampleThemeKey(example), [example]);
  const content = useMemo(() => examplePreviewContent(example), [example]);
  const gradient = useMemo(() => [colours.backdrop, colours.sheet] as const, [colours.backdrop, colours.sheet]);
  const photoUris = useMemo(
    () => (example.photos ?? []).map(p => Image.resolveAssetSource(p)?.uri).filter((u): u is string => !!u),
    [example.photos],
  );
  const labels = useMemo(() => [example.kicker, example.location], [example.kicker, example.location]);
  return (
    <View style={[styles.root, { backgroundColor: P.bg }]}>
      <ProfileStylePreview
        themeKey={themeKey}
        gradient={gradient}
        accent={colours.accent}
        backgroundImage={null}
        brandFont={example.look.brandFont}
        name={example.name}
        logoUri={null}
        logoFraming={null}
        metaLabels={labels}
        pillLabels={labels}
        kicker={example.kicker}
        location={example.location}
        photoUris={photoUris}
        content={content}
        rating={example.rating}
        pinnedBarBottom={USE_BAR_HEIGHT + insets.bottom + 8}
      >
        <View style={{ height: USE_BAR_HEIGHT + 24 }} />
      </ProfileStylePreview>
      <TouchableOpacity
        onPress={onBack}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Back to the examples"
        style={[styles.back, { top: insets.top + 8 }]}
      >
        <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
      </TouchableOpacity>
      <View style={[styles.useBar, { paddingBottom: insets.bottom + 12, backgroundColor: P.surface, borderTopColor: P.border }]}>
        <View style={styles.useBarWords}>
          <Text style={[styles.useBarOverline, { color: P.sub }]}>Example page</Text>
          <Text style={[styles.useBarStyle, { color: P.text }]} numberOfLines={1}>{style.name}</Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onUse();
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: GRID_PAD, paddingTop: 8, paddingBottom: 4 },
  close: { alignSelf: 'flex-start', padding: 4, marginLeft: -4, marginBottom: 6 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 28 },
  sub: { fontSize: 14, lineHeight: 19, marginTop: 4 },
  chipRow: { flexGrow: 0 },
  chips: { paddingHorizontal: GRID_PAD, paddingVertical: 12, gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  chipText: { fontSize: 13, fontWeight: '600' },
  grid: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: GRID_PAD, paddingTop: 4 },
  card: { marginBottom: 18 },
  thumb: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  exampleTag: {
    position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)',
  },
  exampleTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  cardName: { fontFamily: 'BakbakOne-Regular', fontSize: 15, marginTop: 8 },
  cardMeta: { fontSize: 12, marginTop: 2 },
  back: {
    position: 'absolute', left: 14, width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center',
  },
  useBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: USE_BAR_HEIGHT,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: GRID_PAD, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  useBarWords: { flex: 1, marginRight: 12 },
  useBarOverline: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  useBarStyle: { fontFamily: 'BakbakOne-Regular', fontSize: 17, marginTop: 2 },
  useButton: { borderRadius: 22, paddingHorizontal: 20, height: 44, alignItems: 'center', justifyContent: 'center' },
  useButtonText: { fontSize: 15, fontWeight: '700' },
});
