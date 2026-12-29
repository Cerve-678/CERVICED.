// Home's list-shaped sections, drawn to the "the mix" mockup (owner,
// 2026-12-29): Available this week (a Today / Tomorrow / This week switch
// over a card of artists), Book again (a card of rows, each with its own
// button), Top rated (one card at a time, with dots) and Browse by provider
// (a two-column grid of words, no icons).

import React, { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Image } from 'expo-image';
import type { AppTheme } from '../../constants/theme';
import { LogoCircle } from '../../components/FramedLogo';
import { initialsFor } from '../social/presentation';
import { mixCardShadow } from './mixStyles';
import type { MixProvider } from './MixParts';

function RoundLogo({ item, size, P }: { item: MixProvider; size: number; P: AppTheme }) {
  return (
    <View style={[styles.roundLogo, { width: size, height: size, borderRadius: size / 2, backgroundColor: P.accentDim }]}>
      {item.logo?.uri ? (
        <LogoCircle uri={item.logo.uri} framing={item.logoFraming} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <Text style={[styles.initials, { color: P.accentText }]}>{initialsFor(item.name)}</Text>
      )}
    </View>
  );
}

// ── Available this week ──────────────────────────────────────────────────

export type FreeWindow = 'today' | 'tomorrow' | 'week';

/** Artists the card lists at most; See all opens the rest in Search. */
export const FREE_ROWS = 3;

export function AvailableList<T extends MixProvider>({
  byWindow,
  labels,
  metaOf,
  onPress,
  P,
  isDark,
}: {
  byWindow: Record<FreeWindow, readonly T[]>;
  labels: Record<FreeWindow, string>;
  metaOf: (item: T) => string | null;
  onPress: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  const [window, setWindow] = useState<FreeWindow>('week');
  const rows = byWindow[window].slice(0, FREE_ROWS);
  return (
    <View>
      <View style={[styles.segments, { backgroundColor: P.iconBg }]}>
        {(['today', 'tomorrow', 'week'] as const).map(key => {
          const on = key === window;
          // A day with nobody free can't be picked, rather than showing an empty card.
          const empty = byWindow[key].length === 0;
          return (
            <TouchableOpacity
              key={key}
              style={[styles.segment, on && [{ backgroundColor: P.card }, styles.segmentOn], empty && styles.segmentEmpty]}
              onPress={() => setWindow(key)}
              disabled={empty}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: empty }}
            >
              <Text style={[styles.segmentText, { color: P.text }]}>{labels[key]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={[styles.listCard, mixCardShadow(isDark), { backgroundColor: P.card }]}>
        {rows.map((item, i) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.freeRow, i < rows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: P.border }]}
            onPress={() => onPress(item)}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <RoundLogo item={item} size={44} P={P} />
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { color: P.text }]} numberOfLines={1}>{item.name}</Text>
              {metaOf(item) ? <Text style={[styles.rowMeta, { color: P.sub }]} numberOfLines={1}>{metaOf(item)}</Text> : null}
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ── Book again ───────────────────────────────────────────────────────────

export interface BookAgainRow<T extends MixProvider> {
  provider: T;
  /** "Classic infill · last on 5 Dec" */
  line: string | null;
}

export function BookAgainList<T extends MixProvider>({
  rows,
  buttonLabel,
  onOpen,
  onBook,
  P,
  isDark,
}: {
  rows: readonly BookAgainRow<T>[];
  buttonLabel: string;
  onOpen: (item: T) => void;
  onBook: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  return (
    <View style={[styles.listCard, mixCardShadow(isDark), { backgroundColor: P.card }]}>
      {rows.map((row, i) => (
        <View key={row.provider.id} style={styles.againRow}>
          {/* The logo opens the same page as the name beside it, so VoiceOver reads only the name. */}
          <TouchableOpacity onPress={() => onOpen(row.provider)} activeOpacity={0.7} accessible={false} importantForAccessibility="no-hide-descendants">
            <RoundLogo item={row.provider} size={44} P={P} />
          </TouchableOpacity>
          <View style={[styles.againBody, i < rows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: P.border }]}>
            <TouchableOpacity style={styles.rowText} onPress={() => onOpen(row.provider)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={[row.provider.name, row.line].filter(Boolean).join(', ')}>
              <Text style={[styles.rowName, { color: P.text }]} numberOfLines={1}>{row.provider.name}</Text>
              {row.line ? <Text style={[styles.rowMeta, { color: P.sub }]} numberOfLines={1}>{row.line}</Text> : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.againButton, { backgroundColor: P.accentDim }]}
              onPress={() => onBook(row.provider)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${buttonLabel}, ${row.provider.name}`}
            >
              <Text style={[styles.againButtonText, { color: P.accentText }]}>{buttonLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </View>
  );
}

// ── Top rated ────────────────────────────────────────────────────────────

/** "★ 4.9 (88)": the rating to one place, with how many reviews it rests on. */
export function ratingLine(rating: number, reviewCount: number | null | undefined): string | null {
  if (!(rating > 0)) return null;
  const stars = `★ ${rating.toFixed(1)}`;
  return reviewCount && reviewCount > 0 ? `${stars} (${reviewCount})` : stars;
}

/** Cards Top rated swipes through, one at a time. */
export const TOP_RATED_CARDS = 5;

const topRatedKey = (item: { id: string }): string => `top-${item.id}`;

export function TopRatedPager<T extends MixProvider>({
  items,
  width,
  lineOf,
  bookLabel,
  onOpen,
  onBook,
  P,
  isDark,
}: {
  items: readonly T[];
  /** The page's content width: one card fills it. */
  width: number;
  /** "Brows · Walthamstow", and the rating, kept apart so the stars can be bold. */
  lineOf: (item: T) => { fact: string | null; rating: string | null };
  bookLabel: string;
  onOpen: (item: T) => void;
  onBook: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  const shown = useMemo(() => items.slice(0, TOP_RATED_CARDS) as T[], [items]);
  const [page, setPage] = useState(0);
  const renderCard = useCallback(({ item }: { item: T }) => {
    const { fact, rating } = lineOf(item);
    return (
      <View style={{ width }}>
        <TouchableOpacity
          style={[styles.topCard, mixCardShadow(isDark), { backgroundColor: P.card }]}
          onPress={() => onOpen(item)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={[item.name, fact, rating].filter(Boolean).join(', ')}
        >
          <View style={styles.topBand}>
            {item.logo?.uri ? (
              <Image source={item.logo} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={24} transition={0} />
            ) : null}
            <View style={[StyleSheet.absoluteFill, styles.topBandShade]} />
          </View>
          <View style={[styles.topLogo, { borderColor: P.card }]}>
            <RoundLogo item={item} size={54} P={P} />
          </View>
          <View style={styles.topBody}>
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { color: P.text }]} numberOfLines={1}>{item.name}</Text>
              <Text style={[styles.rowMeta, { color: P.sub }]} numberOfLines={1}>
                {fact}
                {fact && rating ? ' · ' : ''}
                {rating ? <Text style={[styles.topRating, { color: P.text }]}>{rating}</Text> : null}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.bookButton, { backgroundColor: P.accent }]}
              onPress={() => onBook(item)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`${bookLabel}, ${item.name}`}
            >
              <Text style={[styles.bookButtonText, { color: P.onAccent }]}>{bookLabel}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </View>
    );
  }, [width, lineOf, bookLabel, onOpen, onBook, P, isDark]);
  const onScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPage(Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1)));
  }, [width]);
  return (
    <View>
      <FlatList
        horizontal
        pagingEnabled
        data={shown}
        keyExtractor={topRatedKey}
        onMomentumScrollEnd={onScrollEnd}
        showsHorizontalScrollIndicator={false}
        style={{ width }}
        renderItem={renderCard}
      />
      {shown.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {shown.map((item, i) => (
            <View key={item.id} style={[styles.dot, i === page ? [styles.dotOn, { backgroundColor: P.accent }] : { backgroundColor: P.border }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ── Browse by provider ───────────────────────────────────────────────────

export const BrowseGrid = memo(function BrowseGrid({
  kinds,
  onPress,
  P,
  isDark,
}: {
  kinds: readonly { key: string; label: string }[];
  onPress: (key: string) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  return (
    <View style={styles.browseGrid}>
      {kinds.map(kind => (
        <TouchableOpacity
          key={kind.key}
          style={[styles.browseTile, mixCardShadow(isDark), { backgroundColor: P.card }]}
          onPress={() => onPress(kind.key)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Text style={[styles.browseLabel, { color: P.text }]} numberOfLines={1}>{kind.label}</Text>
          <Text style={[styles.chevron, { color: P.sub }]}>›</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  roundLogo: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontSize: 14,
    fontWeight: '700',
  },
  segments: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 10,
    marginBottom: 12,
  },
  segment: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentEmpty: {
    opacity: 0.4,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listCard: {
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  freeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 17,
    fontWeight: '600',
  },
  rowMeta: {
    fontSize: 13,
    marginTop: 1,
  },
  againRow: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
  },
  againBody: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 16,
  },
  againButton: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    justifyContent: 'center',
  },
  againButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  topCard: {
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  topBand: {
    height: 124,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    // The band and its shade are the same in light and dark: a dark base the
    // blurred logo sits on, so the white-ringed logo always reads against it.
    backgroundColor: '#2A1A22',
  },
  topBandShade: {
    backgroundColor: 'rgba(20,10,16,0.28)',
  },
  topLogo: {
    position: 'absolute',
    left: 16,
    top: 124 - 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBody: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    paddingTop: 34,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  topRating: {
    fontWeight: '600',
  },
  bookButton: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    justifyContent: 'center',
  },
  bookButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotOn: {
    width: 18,
  },
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  browseTile: {
    width: '48%',
    flexGrow: 1,
    height: 60,
    borderRadius: 16,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  browseLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  chevron: {
    fontSize: 22,
    fontWeight: '300',
  },
});
