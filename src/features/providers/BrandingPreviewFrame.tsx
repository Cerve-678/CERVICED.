/**
 * Branding's full Preview: the provider's page as clients will see it, with
 * the page styles in a column down the right edge (owner, 2026-12-06; no bar
 * along the bottom, 2026-12-07). BrandingScreen supplies the page; nothing
 * here saves.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, FlatList, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MiniProfile } from '../../components/PageStylePicker';
import { PAGE_STYLES, type PageStyle, type PageStyleKey } from '../../constants/pageStyles';
import { withAlpha } from '../../constants/providerThemes';
import { tr, useTranslation } from '../../i18n';

// The column of styles down the right edge is RAIL_WIDTH wide, and stops
// RAIL_BOTTOM above the screen's foot, clear of Riviera's pinned Book bar.
const RAIL_WIDTH = 80;
const RAIL_BOTTOM = 112;
const RAIL_THUMB = 62;
// MiniProfile draws at 116 × 180; the column shows it scaled to RAIL_THUMB wide.
const MINI_WIDTH = 116;
const MINI_HEIGHT = 180;
const RAIL_THUMB_HEIGHT = Math.round((RAIL_THUMB * MINI_HEIGHT) / MINI_WIDTH);
// Each style in the column is a fixed height (gap above, drawing, name), so
// the list can jump straight to any of them without measuring.
const RAIL_GAP = 10;
const RAIL_NAME_HEIGHT = 18;
const RAIL_ITEM_HEIGHT = RAIL_GAP + RAIL_THUMB_HEIGHT + RAIL_NAME_HEIGHT;

/** The Branding screen's own colours, for the column. */
export interface BrandingPreviewPalette {
  bg: string;
  surface: string;
  card: string;
  text: string;
  sub: string;
  border: string;
}

/** The full preview: the page as clients will see it, with the page styles
 *  in a column down the side (owner, 2026-12-06). */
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
  children: React.ReactNode;
  onClose: () => void;
  /** Replaces the column (Custom's Tap Your Page panel). */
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
  const { height: screenHeight } = useWindowDimensions();
  const [railShown, setRailShown] = useState(true);
  const [rail] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(rail, { toValue: railShown ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [railShown, rail]);

  const railTop = insets.top + 64;
  const railBottom = Math.max(RAIL_BOTTOM, insets.bottom + 12);
  const railViewport = screenHeight - railTop - railBottom;
  const railX = rail.interpolate({ inputRange: [0, 1], outputRange: [RAIL_WIDTH, 0] });

  const pickedIndex = PAGE_STYLES.findIndex(s => s.key === pageStyle);

  // The column opens on the style they picked and a style tapped later slides
  // to the middle. Only the styles near the screen are drawn.
  const railRef = useRef<FlatList<PageStyle>>(null);
  const railRows = Math.max(1, Math.floor(railViewport / RAIL_ITEM_HEIGHT));
  // The first pick is placed by initialScrollIndex; later ones slide in.
  const shownStyle = useRef(pageStyle);
  useEffect(() => {
    if (shownStyle.current === pageStyle) return;
    shownStyle.current = pageStyle;
    if (pickedIndex >= 0) railRef.current?.scrollToIndex({ index: pickedIndex, viewPosition: 0.5, animated: true });
  }, [pageStyle, pickedIndex]);
  const renderThumb = useCallback(({ item }: { item: PageStyle }) => {
    const selected = item.key === pageStyle;
    const locked = isLocked(item.key);
    return (
      <TouchableOpacity
        style={previewStyles.railItem}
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
      {children}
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
        <>
          {/* The page styles down the side: a tap swaps the style in place.
              Picking one here is the same as picking it in Page Style; nothing
              saves until Save. */}
          <Animated.View
            style={[
              previewStyles.rail,
              { top: railTop, bottom: railBottom, backgroundColor: withAlpha(P.card, 0.94), transform: [{ translateX: railX }] },
            ]}
            pointerEvents={railShown ? 'auto' : 'none'}
          >
            <FlatList
              ref={railRef}
              data={PAGE_STYLES}
              keyExtractor={item => item.key}
              renderItem={renderThumb}
              extraData={pageStyle}
              getItemLayout={(_, index) => ({ length: RAIL_ITEM_HEIGHT, offset: RAIL_ITEM_HEIGHT * index, index })}
              // Opens with their pick about the middle of the column.
              initialScrollIndex={Math.max(0, Math.min(pickedIndex - Math.floor(railRows / 2), PAGE_STYLES.length - railRows))}
              initialNumToRender={railRows + 2}
              windowSize={5}
              showsVerticalScrollIndicator={false}
              ListFooterComponent={<View style={{ height: RAIL_GAP }} />}
            />
          </Animated.View>
          {/* Tucks the column away, to see the whole page. */}
          <Animated.View
            style={[previewStyles.railTab, { top: railTop + railViewport / 2 - 30, backgroundColor: withAlpha(P.card, 0.94), transform: [{ translateX: railX }] }]}
          >
            <TouchableOpacity
              style={previewStyles.railTabButton}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setRailShown(shown => !shown);
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={tr(railShown ? 'providerProfile.ui.previewHideStyles' : 'providerProfile.ui.previewShowStyles')}
            >
              <Ionicons name={railShown ? 'chevron-forward' : 'chevron-back'} size={16} color={P.text} />
            </TouchableOpacity>
          </Animated.View>
        </>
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
  rail: {
    position: 'absolute',
    right: 0,
    width: RAIL_WIDTH,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: -4, height: 0 },
  },
  railItem: { height: RAIL_ITEM_HEIGHT, paddingTop: RAIL_GAP, alignItems: 'center' },
  thumb: {
    width: RAIL_THUMB,
    height: RAIL_THUMB_HEIGHT,
    borderRadius: 10,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  thumbOn: { borderWidth: 2.5 },
  thumbLocked: { opacity: 0.6 },
  thumbScale: {
    width: MINI_WIDTH,
    height: MINI_HEIGHT,
    transform: [{ scale: RAIL_THUMB / MINI_WIDTH }],
    transformOrigin: 'top left',
  },
  thumbLock: {
    position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  thumbName: { fontFamily: 'BakbakOne-Regular', fontSize: 11, lineHeight: 14, marginTop: 4, maxWidth: RAIL_WIDTH - 8, textAlign: 'center' },
  railTab: {
    position: 'absolute',
    right: RAIL_WIDTH,
    width: 32,
    height: 60,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  railTabButton: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
