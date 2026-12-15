/**
 * Branding's full Preview: the provider's page as clients will see it, with
 * the page styles as a strip of little page drawings along the bottom that
 * folds down to one line (owner picked mockup A, 2026-12-15). BrandingScreen
 * supplies the page; nothing here saves.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, FlatList, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MiniProfile } from './PageStylePicker';
import { PAGE_STYLES, type PageStyle, type PageStyleKey } from '../../constants/pageStyles';
import { withAlpha } from '../../constants/providerThemes';
import { tr, useTranslation } from '../../i18n';

// The strip: a header line (name, "n of 79", the fold arrow) over a row of
// drawings. Folded, only the header line shows.
const STRIP_HEADER = 50;
const STRIP_SIDE = 16;
// Each drawing is the top of a MiniProfile (drawn at 116 × 180), scaled to
// THUMB_WIDTH wide and cut off at THUMB_HEIGHT: the top is where styles differ.
const MINI_WIDTH = 116;
const MINI_HEIGHT = 180;
const THUMB_WIDTH = 64;
const THUMB_HEIGHT = 80;
const THUMB_GAP = 10;
const THUMB_NAME_HEIGHT = 19;
// Each style in the row is a fixed width, so the row can jump straight to any
// of them without measuring. The row's own padding keeps the first drawing
// STRIP_SIDE in from the edge.
const ITEM_WIDTH = THUMB_WIDTH + THUMB_GAP;
const ROW_PAD = STRIP_SIDE - THUMB_GAP / 2;
const ROW_HEIGHT = THUMB_HEIGHT + THUMB_NAME_HEIGHT + 4;

/** The Branding screen's own colours, for the strip. */
export interface BrandingPreviewPalette {
  bg: string;
  surface: string;
  card: string;
  text: string;
  sub: string;
  border: string;
}

/** The full preview: the page as clients will see it, with the page styles
 *  as a strip of drawings along the bottom (owner, 2026-12-15). */
export function BrandingPreviewFrame({
  children,
  onClose,
  pageStyle,
  onPickStyle,
  isLocked,
  onLockedPress,
  renderBar,
  palette: P,
  thumb,
}: {
  /** The page. footRoom is how much of the screen's foot the strip covers,
   *  so the page can scroll clear of it. */
  children: (footRoom: number) => React.ReactNode;
  onClose: () => void;
  /** Replaces the strip (Custom's Tap Your Page panel). */
  renderBar?: ((bottomInset: number) => React.ReactNode) | undefined;
  pageStyle: PageStyleKey;
  onPickStyle: (key: PageStyleKey) => void;
  isLocked: (key: PageStyleKey) => boolean;
  onLockedPress: () => void;
  palette: BrandingPreviewPalette;
  /** What each style's little page is drawn with. */
  thumb: { gradient: readonly string[]; accent: string; sheet: string; cardColour: string; backgroundImage: string | null };
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const [stripOpen, setStripOpen] = useState(true);
  const [open] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(open, { toValue: stripOpen ? 1 : 0, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [stripOpen, open]);

  const footPad = Math.max(insets.bottom, 12);
  const stripY = open.interpolate({ inputRange: [0, 1], outputRange: [ROW_HEIGHT, 0] });
  const footRoom = renderBar ? 0 : STRIP_HEADER + footPad + (stripOpen ? ROW_HEIGHT : 0);

  const pickedIndex = PAGE_STYLES.findIndex(s => s.key === pageStyle);
  const picked = pickedIndex >= 0 ? PAGE_STYLES[pickedIndex] : undefined;

  // The row opens on the style they picked and a style tapped later slides
  // to the middle. Only the styles near the screen are drawn.
  const rowRef = useRef<FlatList<PageStyle>>(null);
  const rowCount = Math.max(1, Math.floor((screenWidth - 2 * ROW_PAD) / ITEM_WIDTH));
  // The first pick is placed by initialScrollIndex; later ones slide in.
  const shownStyle = useRef(pageStyle);
  useEffect(() => {
    if (shownStyle.current === pageStyle) return;
    shownStyle.current = pageStyle;
    if (pickedIndex >= 0) rowRef.current?.scrollToIndex({ index: pickedIndex, viewPosition: 0.5, animated: true });
  }, [pageStyle, pickedIndex]);
  const renderThumb = useCallback(({ item }: { item: PageStyle }) => {
    const selected = item.key === pageStyle;
    const locked = isLocked(item.key);
    return (
      <TouchableOpacity
        style={previewStyles.item}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          if (locked) onLockedPress();
          else onPickStyle(item.key);
        }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={locked ? tr('providerProfile.ui.previewStyleLocked', { style: item.name }) : item.name}
      >
        <View style={[previewStyles.thumb, { borderColor: selected ? P.text : P.border }, selected && previewStyles.thumbOn, locked && previewStyles.thumbLocked]}>
          <View style={previewStyles.thumbScale} pointerEvents="none">
            <MiniProfile
              style={item}
              gradient={thumb.gradient}
              accent={thumb.accent}
              sheet={thumb.sheet}
              cardColour={thumb.cardColour}
              backgroundImage={thumb.backgroundImage}
            />
          </View>
          {locked ? (
            <View style={previewStyles.thumbLock}>
              <Ionicons name="lock-closed" size={10} color="#FFFFFF" />
            </View>
          ) : null}
        </View>
        <Text style={[previewStyles.thumbName, { color: selected ? P.text : P.sub }]} numberOfLines={1}>{item.name}</Text>
      </TouchableOpacity>
    );
  }, [pageStyle, isLocked, onLockedPress, onPickStyle, P, thumb.gradient, thumb.accent, thumb.sheet, thumb.cardColour, thumb.backgroundImage]);

  return (
    <View style={previewStyles.root}>
      {children(footRoom)}
      <TouchableOpacity
        style={[previewStyles.close, { top: insets.top + 10 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onClose();
        }}
        activeOpacity={0.7}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={tr('providerProfile.ui.closeThePreview')}
      >
        <Ionicons name="close" size={22} color="#1F1A18" />
      </TouchableOpacity>
      <View style={[previewStyles.badge, { top: insets.top + 14 }]} pointerEvents="none">
        <Text style={previewStyles.badgeText}>{tr('textSizing.section.preview')}</Text>
      </View>
      {renderBar ? renderBar(insets.bottom) : (
        // The page styles along the bottom: a tap swaps the style in place.
        // Picking one here is the same as picking it in Page Style; nothing
        // saves until Save. Folded, the row slides down behind the foot and
        // only the header line stays.
        <Animated.View
          style={[
            previewStyles.strip,
            { paddingBottom: footPad, backgroundColor: withAlpha(P.card, 0.94), transform: [{ translateY: stripY }] },
          ]}
        >
          <TouchableOpacity
            style={previewStyles.header}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setStripOpen(shown => !shown);
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ expanded: stripOpen }}
            accessibilityLabel={tr(stripOpen ? 'providerProfile.ui.previewHideStyles' : 'providerProfile.ui.previewShowStyles')}
          >
            <View style={previewStyles.headerText}>
              <Text style={[previewStyles.styleName, { color: P.text }]} numberOfLines={1}>{picked?.name ?? ''}</Text>
              {picked ? (
                <Text style={[previewStyles.position, { color: P.sub }]}>
                  {tr('providerProfile.ui.previewStylePosition', { position: pickedIndex + 1, total: PAGE_STYLES.length })}
                </Text>
              ) : null}
            </View>
            <View style={[previewStyles.chevron, { backgroundColor: withAlpha(P.text, 0.1) }]}>
              <Ionicons name={stripOpen ? 'chevron-down' : 'chevron-up'} size={16} color={P.text} />
            </View>
          </TouchableOpacity>
          <Animated.View style={{ height: ROW_HEIGHT, opacity: open }} pointerEvents={stripOpen ? 'auto' : 'none'}>
            <FlatList
              ref={rowRef}
              horizontal
              data={PAGE_STYLES}
              keyExtractor={item => item.key}
              renderItem={renderThumb}
              extraData={pageStyle}
              getItemLayout={(_, index) => ({ length: ITEM_WIDTH, offset: ROW_PAD + ITEM_WIDTH * index, index })}
              // Opens with their pick about the middle of the row.
              initialScrollIndex={Math.max(0, Math.min(pickedIndex - Math.floor(rowCount / 2), PAGE_STYLES.length - rowCount))}
              initialNumToRender={rowCount + 2}
              windowSize={5}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={previewStyles.rowContent}
            />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

const previewStyles = StyleSheet.create({
  root: { flex: 1 },
  close: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    backgroundColor: 'rgba(20,16,14,0.6)',
  },
  badgeText: { fontFamily: 'BakbakOne-Regular', fontSize: 10, letterSpacing: 1.2, color: '#FFFFFF' },
  strip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -4 },
  },
  header: {
    height: STRIP_HEADER,
    paddingHorizontal: STRIP_SIDE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, marginRight: 12 },
  styleName: { fontFamily: 'BakbakOne-Regular', fontSize: 14, flexShrink: 1 },
  position: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 11, marginLeft: 8 },
  chevron: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rowContent: { paddingHorizontal: ROW_PAD },
  item: { width: ITEM_WIDTH, alignItems: 'center' },
  thumb: {
    width: THUMB_WIDTH,
    height: THUMB_HEIGHT,
    borderRadius: 10,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  thumbOn: { borderWidth: 2.5 },
  thumbLocked: { opacity: 0.6 },
  thumbScale: {
    width: MINI_WIDTH,
    height: MINI_HEIGHT,
    transform: [{ scale: THUMB_WIDTH / MINI_WIDTH }],
    transformOrigin: 'top left',
  },
  thumbLock: {
    position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  thumbName: { fontFamily: 'BakbakOne-Regular', fontSize: 10, lineHeight: 14, marginTop: 5, maxWidth: ITEM_WIDTH - 4, textAlign: 'center' },
});
