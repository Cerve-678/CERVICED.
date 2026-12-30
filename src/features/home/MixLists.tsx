// Home's list-shaped sections, drawn to the "the mix" mockup (owner,
// 2026-12-29): Available this week (a sliding Today / Tomorrow / This week
// switch in a grey track, over cards that also swipe sideways), Book again (a card of rows,
// each with its own button) and Top rated (one card at a time, with dots).

import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import { Image } from 'expo-image';
import type { AppTheme } from '../../constants/theme';
import { LogoCircle } from '../../components/FramedLogo';
import { initialsFor } from '../social/presentation';
import { mixCardShadow } from './mixStyles';
import SlidingTabs from '../../components/SlidingTabs';
import type { MixProvider } from './MixParts';
import type { FreeSlot } from './freeTime';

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

const FREE_WINDOWS: readonly FreeWindow[] = ['today', 'tomorrow', 'week'];

export function AvailableList<T extends MixProvider>({
  byWindow,
  labels,
  noneLabels,
  metaOf,
  timesOf,
  onPress,
  P,
  isDark,
}: {
  byWindow: Record<FreeWindow, readonly T[]>;
  labels: Record<FreeWindow, string>;
  /** "None today": what a day with nobody free says, instead of an empty card. */
  noneLabels: Record<FreeWindow, string>;
  metaOf: (item: T) => string | null;
  /** Their next free times in this tab's window, drawn as boxes under the name. */
  timesOf: (item: T, window: FreeWindow) => readonly FreeSlot[];
  onPress: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  const [window, setWindow] = useState<FreeWindow>('week');
  const [pageWidth, setPageWidth] = useState(0);
  const pagerRef = useRef<FlatList<FreeWindow>>(null);
  const tabs = useMemo(() => FREE_WINDOWS.map(key => ({ key, label: labels[key] })), [labels]);

  // The switch and the swipe move together: a tap slides the cards, a
  // swipe moves the switch.
  const pick = useCallback((key: FreeWindow) => {
    setWindow(key);
    pagerRef.current?.scrollToIndex({ index: FREE_WINDOWS.indexOf(key), animated: true });
  }, []);
  const settle = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageWidth <= 0) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
    const key = FREE_WINDOWS[Math.max(0, Math.min(FREE_WINDOWS.length - 1, index))];
    if (key) setWindow(key);
  }, [pageWidth]);

  const renderPage = useCallback(({ item: key }: { item: FreeWindow }) => {
    const rows = byWindow[key].slice(0, FREE_ROWS);
    return (
      <View style={[styles.freePage, { width: pageWidth }]}>
        <View style={[styles.listCard, mixCardShadow(isDark), { backgroundColor: P.card }]}>
          {rows.length === 0 ? (
            <View style={styles.freeNone}>
              <Text style={[styles.freeNoneText, { color: P.sub }]}>{noneLabels[key]}</Text>
            </View>
          ) : rows.map((item, i) => {
            const times = timesOf(item, key);
            return (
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
                {times.length > 0 ? (
                  <View style={styles.freeTimes}>
                    {times.map(slot => (
                      <View key={slot.key} style={[styles.freeBox, { borderColor: P.text }]}>
                        {slot.day ? <Text style={[styles.freeBoxDay, { color: P.sub }]} numberOfLines={1} adjustsFontSizeToFit>{slot.day}</Text> : null}
                        <Text style={[styles.freeBoxTime, { color: P.text }]} numberOfLines={1} adjustsFontSizeToFit>{slot.time}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  }, [byWindow, isDark, metaOf, noneLabels, onPress, P, pageWidth, timesOf]);

  return (
    <View onLayout={event => setPageWidth(event.nativeEvent.layout.width)}>
      {/* The switch sits in its own track (owner, 2026-12-29: "keep the
          container"), with the accent capsule sliding inside it. */}
      <View style={[styles.freeSwitch, { backgroundColor: P.iconBg }]}>
        <SlidingTabs
          tabs={tabs}
          activeKey={window}
          onPress={pick}
          accentColor={P.accent}
          activeTextColor={P.onAccent}
          inactiveTextColor={P.text}
          scrollable={false}
          height={34}
        />
      </View>
      {pageWidth > 0 && (
        <FlatList
          ref={pagerRef}
          horizontal
          pagingEnabled
          data={FREE_WINDOWS}
          keyExtractor={key => key}
          renderItem={renderPage}
          extraData={pageWidth}
          initialScrollIndex={FREE_WINDOWS.indexOf(window)}
          getItemLayout={(_, index) => ({ length: pageWidth, offset: pageWidth * index, index })}
          onMomentumScrollEnd={settle}
          showsHorizontalScrollIndicator={false}
          // Room for the cards' shadow, which the pager would clip.
          style={styles.freePager}
          nestedScrollEnabled
        />
      )}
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
        <PressableScale
          style={[styles.topCard, mixCardShadow(isDark), { backgroundColor: P.card }]}
          onPress={() => onOpen(item)}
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
        </PressableScale>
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
  freeSwitch: {
    // A row, so the switch's flex: 1 wrapper fills the track's width.
    flexDirection: 'row',
    padding: 3,
    borderRadius: 20,
    marginBottom: 12,
  },
  freePager: {
    marginVertical: -10,
  },
  freePage: {
    paddingVertical: 10,
  },
  freeNone: {
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeNoneText: {
    fontSize: 15,
    fontWeight: '500',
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
  // Square boxes under the name, one per free time: a plain outline in the
  // text colour, no fill (owner, 2026-12-30: "just black outline").
  freeTimes: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 6,
  },
  // Small boxes the size of their words (owner, 2026-12-30: "smaller"); they
  // only shrink if five long times would run past the row.
  freeBox: {
    flexShrink: 1,
    minWidth: 0,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
  },
  freeBoxDay: {
    fontSize: 9.5,
    fontWeight: '500',
  },
  freeBoxTime: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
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
});
