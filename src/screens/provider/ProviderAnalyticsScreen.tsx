import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path, Line as SvgLine, Circle as SvgCircle } from 'react-native-svg';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from '../../components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { forgetCachedReads, getMyClientsSeenBefore, getProviderBookings, getMyProviderReviews, getMyProviderSaverCount, getProviderTipsByBooking } from '../../services/databaseService';
import { clientMix, hoursFromMinutes, minutesWorked, type ClientMix } from '../../utils/providerClientStats';
import { mapDbBookingToConfirmed } from '../../services/bookingService';
import type { BookingWithAddOns, ReviewWithUser } from '../../types/database';
import { ThemedBackground } from '../../components/ThemedBackground';
import {
  AnalyticsHeader,
  BarChart,
  CHART,
  DeckCard,
  HeroGradient,
  InsightStrip,
  LivePulse,
  PressScale,
  RangeSelector,
  Reveal,
  SectionLabel,
  StatTile,
  AnimatedNumber,
  accentColor,
  heroText,
  tileWidth,
  type IoniconName,
} from '../../components/analytics/AnalyticsKit';
import { dateToYMD, formatShortDate, monthName } from '../../utils/dateUtils';
import { useTranslation, tr, type TranslationKey } from '../../i18n';
import {
  chartBuckets,
  currentWindow,
  inWindow,
  previousPeriodLabel,
  previousWindow,
  type AnalyticsRange,
} from '../../utils/analyticsPeriod';
import { trp } from '../../i18n';
const AnimatedCircle = Animated.createAnimatedComponent(SvgCircle);


// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtGBP(n: number) {
  return n >= 1000 ? `£${(n / 1000).toFixed(1)}k` : `£${n.toFixed(0)}`;
}

// Anchors to the 1st before subtracting so short months (e.g. Feb) don't
// overflow into the next month when today's day-of-month doesn't exist there.
function monthsAgo(offset: number): Date {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - offset);
  return d;
}

function monthKey(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Service price + add-ons, plus any tip the client paid for that booking. */
function totalForBookings(bs: BookingWithAddOns[], tips?: ReadonlyMap<string, number>): number {
  return bs.reduce((s, b) => {
    const addOns = b.add_ons?.reduce((a, x) => a + (x.price_snapshot ?? 0), 0) ?? 0;
    return s + (b.base_price ?? 0) + addOns + (tips?.get(b.id) ?? 0);
  }, 0);
}

function tipsForBookings(bs: BookingWithAddOns[], tips: ReadonlyMap<string, number>): number {
  return bs.reduce((s, b) => s + (tips.get(b.id) ?? 0), 0);
}

function revenueOf(b: BookingWithAddOns): number {
  const addOns = b.add_ons?.reduce((a, x) => a + (x.price_snapshot ?? 0), 0) ?? 0;
  return (b.base_price ?? 0) + addOns;
}

// What one chart bar represents, so the heading names the unit rather than
// leaving the reader to guess ("Revenue by month" vs "…by day"/"…by quarter").
type Bucket = 'day' | 'month' | 'quarter';
function bucketOf(range: Range): Bucket {
  switch (range) {
    case '7d': return 'day';
    case '90d': return 'quarter';
    default: return 'month'; // 6mo and All are both monthly buckets
  }
}
const REVENUE_BY_KEYS: Record<Bucket, TranslationKey> = {
  day: 'providerBusiness.analytics.revenueBy.day',
  month: 'providerBusiness.analytics.revenueBy.month',
  quarter: 'providerBusiness.analytics.revenueBy.quarter',
};
const STRONGEST_KEYS: Record<Bucket, TranslationKey> = {
  day: 'providerBusiness.analytics.insight.strongestDay',
  month: 'providerBusiness.analytics.insight.strongestMonth',
  quarter: 'providerBusiness.analytics.insight.strongestQuarter',
};

/** One plain-English sentence about the selected period, built from the real
 *  bookings so it can never assert something that didn't happen. Returns null
 *  when there's nothing yet worth saying (the strip then hides). */
function buildInsight(
  range: Range,
  inRange: BookingWithAddOns[],
  chartData: { label: string; revenue: number; bookings: number }[],
  noShow: number,
): string | null {
  const completed = inRange.filter(b => b.status === 'completed');
  if (completed.length === 0) return null;

  const clauses: string[] = [];

  // Top-earning service by revenue (only interesting when there's more than one).
  const byService = new Map<string, number>();
  for (const b of completed) {
    byService.set(b.service_name_snapshot, (byService.get(b.service_name_snapshot) ?? 0) + revenueOf(b));
  }
  const topSvc = Array.from(byService.entries()).sort((a, b) => b[1] - a[1])[0];
  if (topSvc && byService.size > 1) clauses.push(tr('providerBusiness.analytics.insight.topEarner', { service: topSvc[0] }));

  // Best bucket in the chart (only meaningful with more than one populated bar).
  const withRev = chartData.filter(d => d.revenue > 0);
  if (withRev.length > 1) {
    const best = withRev.reduce((m, d) => (d.revenue > m.revenue ? d : m), withRev[0]!);
    clauses.push(tr(STRONGEST_KEYS[bucketOf(range)], { label: best.label }));
  }

  // No-shows, only if there are none (a small win worth naming) — a non-zero
  // count is already visible in the tiles, so don't repeat bad news here.
  if (noShow === 0 && completed.length >= 3) clauses.push(tr('providerBusiness.analytics.insight.noNoShows'));

  if (clauses.length === 0) return null;
  // Join naturally: "a", "a, and b", "a, b, and c" (the last joiner is per language).
  const joined =
    clauses.length === 1
      ? clauses[0]!
      : clauses.slice(0, -1).join(', ') + tr('providerBusiness.analytics.insight.and') + clauses[clauses.length - 1];
  return joined.charAt(0).toUpperCase() + joined.slice(1) + '.';
}

// ── Top services ──────────────────────────────────────────────────────────────

function TopServices({
  bookings,
  dark,
  theme,
}: {
  bookings: BookingWithAddOns[];
  dark: boolean;
  theme: any;
}) {
  const ranked = useMemo(() => {
    const map = new Map<string, { count: number; revenue: number }>();
    for (const b of bookings.filter(b => b.status === 'completed')) {
      const name = b.service_name_snapshot;
      const addOns = b.add_ons?.reduce((s, a) => s + (a.price_snapshot ?? 0), 0) ?? 0;
      const rev    = (b.base_price ?? 0) + addOns;
      const cur    = map.get(name) ?? { count: 0, revenue: 0 };
      map.set(name, { count: cur.count + 1, revenue: cur.revenue + rev });
    }
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [bookings]);

  const { t, tp } = useTranslation();
  const maxRev = Math.max(...ranked.map(r => r.revenue), 1);

  if (ranked.length === 0) return null;

  return (
    <DeckCard dark={dark} style={{ marginBottom: 16 }}>
      <View style={svc.inner}>
        <Text style={[svc.heading, { color: theme.text }]}>{t('providerBusiness.analytics.topServices')}</Text>
        {ranked.map((item, i) => {
          const fill = item.revenue / maxRev;
          const COLORS = [accentColor(dark), CHART.blue, CHART.teal, CHART.green, CHART.amber];
          const c = COLORS[i % COLORS.length]!;
          return (
            <View key={item.name} style={svc.row}>
              <View style={[svc.rank, { backgroundColor: c + '1A' }]}>
                <Text style={[svc.rankText, { color: c }]}>{i + 1}</Text>
              </View>
              <View style={svc.nameCol}>
                <Text style={[svc.name, { color: theme.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={[svc.track, { backgroundColor: c + '1A' }]}>
                  <AnimatedFillBar fraction={fill} color={c} />
                </View>
              </View>
              <View style={svc.right}>
                <Text style={[svc.rev, { color: theme.text }]}>{fmtGBP(item.revenue)}</Text>
                <Text style={[svc.cnt, { color: theme.secondaryText }]}>{item.count}×</Text>
              </View>
            </View>
          );
        })}
      </View>
    </DeckCard>
  );
}

// Analytics bars and lines animate on the UI thread (Reanimated), so the
// screen's data arriving and re-rendering never makes them stutter. Spring
// numbers are RN's old tension/friction converted with RN's own formula
// (stiffness = (tension - 30) * 3.62 + 194, damping = (friction - 8) * 3 + 25),
// so the motion feels the same as before.
const FILL_SPRING = { stiffness: 266, damping: 28, mass: 1 }; // was tension 50, friction 9
const STAR_SPRING = { stiffness: 303, damping: 31, mass: 1 }; // was tension 60, friction 10

function AnimatedFillBar({ fraction, color, height }: { fraction: number; color: string; height?: number }) {
  const anim = useSharedValue(0);
  useEffect(() => {
    anim.set(withSpring(fraction, FILL_SPRING));
  }, [anim, fraction]);
  const widthStyle = useAnimatedStyle(() => ({ width: `${anim.get() * 100}%` }));
  return (
    <Animated.View
      style={[
        svc.fill,
        height !== undefined && { height, borderRadius: 0 },
        { backgroundColor: color },
        widthStyle,
      ]}
    />
  );
}

const svc = StyleSheet.create({
  inner:    { padding: 20, gap: 14 },
  heading:  { fontSize: 14, fontWeight: '700', letterSpacing: -0.2 },
  row:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rank:     { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rankText: { fontSize: 11, fontWeight: '800' },
  nameCol:  { flex: 1, gap: 5 },
  name:     { fontSize: 13, fontWeight: '600' },
  track:    { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill:     { height: 4, borderRadius: 2 },
  right:    { alignItems: 'flex-end', gap: 1 },
  rev:      { fontSize: 13, fontWeight: '700' },
  cnt:      { fontSize: 10 },
});

// ── Booking stream (recent) ───────────────────────────────────────────────────

function RecentStream({
  bookings,
  dark,
  theme,
  onPress,
}: {
  bookings: BookingWithAddOns[];
  dark: boolean;
  theme: any;
  onPress: (b: BookingWithAddOns) => void;
}) {
  const recent = useMemo(
    () =>
      [...bookings]
        .sort((a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        .slice(0, 6),
    [bookings]
  );
  const { t, tp } = useTranslation();

  if (recent.length === 0) return null;

  const STATUS_COL: Record<string, string> = {
    completed: CHART.green, cancelled: CHART.pink, pending: CHART.amber,
    confirmed: CHART.blue, no_show: CHART.amber, in_progress: accentColor(dark),
  };

  return (
    <DeckCard dark={dark} style={{ marginBottom: 16 }}>
      <View style={stream.inner}>
        <Text style={[stream.heading, { color: theme.text }]}>{t('providerBusiness.analytics.recentActivityTitle')}</Text>
        {recent.map((b, i) => {
          const color = STATUS_COL[b.status] ?? '#8E8E93';
          const addOns = b.add_ons?.reduce((s, a) => s + (a.price_snapshot ?? 0), 0) ?? 0;
          const total  = (b.base_price ?? 0) + addOns;
          const isLast = i === recent.length - 1;
          return (
            <PressScale key={b.id} onPress={() => onPress(b)} haptic="light" style={stream.row}>
              {/* timeline */}
              <View style={stream.timelineCol}>
                <View style={[stream.dot, { backgroundColor: color }]} />
                {!isLast && (
                  <View style={[stream.line, { backgroundColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]} />
                )}
              </View>
              <View style={stream.body}>
                <View style={stream.topRow}>
                  <Text style={[stream.service, { color: theme.text }]} numberOfLines={1}>
                    {b.service_name_snapshot}
                  </Text>
                  <Text style={[stream.price, { color: theme.text }]}>£{total.toFixed(2)}</Text>
                </View>
                <Text style={[stream.client, { color: theme.secondaryText }]} numberOfLines={1}>
                  {b.customer_name?.trim() || t('providerBusiness.analytics.client')} · {formatShortDate(b.booking_date)}
                </Text>
              </View>
            </PressScale>
          );
        })}
      </View>
    </DeckCard>
  );
}

const stream = StyleSheet.create({
  inner:       { padding: 20, gap: 0 },
  heading:     { fontSize: 14, fontWeight: '700', letterSpacing: -0.2, marginBottom: 14 },
  row:         { flexDirection: 'row', gap: 12, paddingBottom: 14 },
  timelineCol: { width: 16, alignItems: 'center' },
  dot:         { width: 10, height: 10, borderRadius: 5 },
  line:        { flex: 1, width: 1.5, marginTop: 4 },
  body:        { flex: 1, gap: 3 },
  topRow:      { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  service:     { fontSize: 13, fontWeight: '600', flex: 1 },
  price:       { fontSize: 13, fontWeight: '700' },
  client:      { fontSize: 12 },
});

// ── New vs returning clients ──────────────────────────────────────────────────

function ClientMixCard({ mix, dark, theme }: { mix: ClientMix; dark: boolean; theme: any }) {
  const { t } = useTranslation();
  const newFrac = mix.served > 0 ? mix.newClients / mix.served : 0;
  const pct = (n: number) => `${Math.round(mix.served > 0 ? (n / mix.served) * 100 : 0)}%`;
  const rows = [
    { key: 'returning', label: t('providerBusiness.analytics.clientMix.returning'), hint: t('providerBusiness.analytics.clientMix.returningHint'), count: mix.returning, color: CHART.green },
    { key: 'new', label: t('providerBusiness.analytics.clientMix.new'), hint: t('providerBusiness.analytics.clientMix.newHint'), count: mix.newClients, color: CHART.blue },
  ];
  return (
    <DeckCard dark={dark}>
      <View style={mixS.inner}>
        <Text style={[mixS.heading, { color: theme.text }]}>{t('providerBusiness.analytics.clientMix.title')}</Text>
        <View style={[mixS.track, { backgroundColor: CHART.green }]}>
          <AnimatedFillBar fraction={newFrac} color={CHART.blue} height={8} />
        </View>
        {rows.map(r => (
          <View key={r.key} style={mixS.row}>
            <View style={[mixS.dot, { backgroundColor: r.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={[mixS.label, { color: theme.text }]}>{r.label}</Text>
              <Text style={[mixS.hint, { color: theme.secondaryText }]}>{r.hint}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[mixS.count, { color: theme.text }]}>{r.count}</Text>
              <Text style={[mixS.hint, { color: theme.secondaryText }]}>{pct(r.count)}</Text>
            </View>
          </View>
        ))}
      </View>
    </DeckCard>
  );
}

const mixS = StyleSheet.create({
  inner:   { padding: 20, gap: 14 },
  heading: { fontSize: 14, fontWeight: '700', letterSpacing: -0.2 },
  track:   { height: 8, borderRadius: 4, overflow: 'hidden' },
  row:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot:     { width: 8, height: 8, borderRadius: 4 },
  label:   { fontSize: 13, fontWeight: '600' },
  hint:    { fontSize: 10 },
  count:   { fontSize: 15, fontWeight: '800' },
});

// ── Completion ring (true animated SVG arc) ───────────────────────────────────

function CompletionRing({
  rate,
  dark,
  theme,
}: {
  rate: number;
  dark: boolean;
  theme: any;
}) {
  const { t, tp } = useTranslation();
  // Green, like the legend's Completed dot and the Completed tile above.
  const ringColor = CHART.green;
  const anim = useSharedValue(0);
  const [displayPct, setDisplayPct] = useState(0);
  useEffect(() => {
    anim.set(0);
    anim.set(withTiming(rate, { duration: 1100, easing: Easing.out(Easing.cubic) }));
  }, [anim, rate]);
  // The number counts up with the ring, but only re-renders when the whole
  // percentage actually changes, not on every frame.
  useAnimatedReaction(
    () => Math.round(anim.get() * 100),
    (pct, prev) => {
      if (pct !== prev) runOnJS(setDisplayPct)(pct);
    },
  );

  const SIZE  = 110;
  const THICK = 10;
  const R     = (SIZE - THICK) / 2;
  const CIRC  = 2 * Math.PI * R;

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - anim.get()) }));

  return (
    <DeckCard dark={dark} style={{ marginBottom: 16 }}>
      <View style={ring.inner}>
        <Text style={[ring.heading, { color: theme.text }]}>{t('providerBusiness.analytics.completionRate')}</Text>
        <View style={ring.row}>
          <View style={[ring.container, { width: SIZE, height: SIZE }]}>
            <Svg width={SIZE} height={SIZE}>
              <SvgCircle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                stroke={ringColor + (dark ? '29' : '1F')}
                strokeWidth={THICK}
                fill="none"
              />
              <AnimatedCircle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                stroke={ringColor}
                strokeWidth={THICK}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${CIRC} ${CIRC}`}
                animatedProps={ringProps}
                rotation={-90}
                originX={SIZE / 2}
                originY={SIZE / 2}
              />
            </Svg>
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <Text style={[ring.pct, { color: ringColor }]}>{displayPct}%</Text>
              <Text style={[ring.sub, { color: theme.secondaryText }]}>{t('providerBusiness.analytics.completedLower')}</Text>
            </View>
          </View>
          <View style={ring.stats}>
            <View style={ring.statRow}>
              <View style={[ring.dot, { backgroundColor: CHART.green }]} />
              <Text style={[ring.statLabel, { color: theme.secondaryText }]}>{t('providerBusiness.analytics.completed')}</Text>
            </View>
            <View style={ring.statRow}>
              <View style={[ring.dot, { backgroundColor: CHART.amber }]} />
              <Text style={[ring.statLabel, { color: theme.secondaryText }]}>{t('providerBusiness.analytics.pending')}</Text>
            </View>
            <View style={ring.statRow}>
              <View style={[ring.dot, { backgroundColor: CHART.pink }]} />
              <Text style={[ring.statLabel, { color: theme.secondaryText }]}>{t('providerBusiness.analytics.cancelled')}</Text>
            </View>
          </View>
        </View>
      </View>
    </DeckCard>
  );
}

const ring = StyleSheet.create({
  inner:     { padding: 20, gap: 14 },
  heading:   { fontSize: 14, fontWeight: '700', letterSpacing: -0.2 },
  row:       { flexDirection: 'row', alignItems: 'center', gap: 24 },
  container: { alignItems: 'center', justifyContent: 'center' },
  pct:       { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  sub:       { fontSize: 10, fontWeight: '500' },
  stats:     { flex: 1, gap: 10 },
  statRow:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot:       { width: 8, height: 8, borderRadius: 4 },
  statLabel: { fontSize: 12 },
});

// ── Rating analytics ──────────────────────────────────────────────────────────

const ratingChartWidth = (screenWidth: number) => screenWidth - 80; // body pad 20×2 + card pad 20×2
const RATING_CHART_H = 88;
const RATING_MONTHS  = 6;

function StarDistRow({
  star, count, total, dark, theme,
}: {
  star: number; count: number; total: number; dark: boolean; theme: any;
}) {
  const pct  = total > 0 ? count / total : 0;
  const anim = useSharedValue(0);
  useEffect(() => {
    anim.set(withSpring(pct, STAR_SPRING));
  }, [anim, pct]);
  const widthStyle = useAnimatedStyle(() => ({ width: `${anim.get() * 100}%` }));
  const color = star >= 4 ? CHART.green : star === 3 ? CHART.amber : CHART.pink;
  return (
    <View style={rta.starRow}>
      <View style={rta.starLabelGroup}>
        {Array.from({ length: star }, (_, i) => (
          <Ionicons key={i} name="star" size={9} color={CHART.amber} />
        ))}
      </View>
      <View style={[rta.track, { backgroundColor: dark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)' }]}>
        <Animated.View
          style={[
            rta.trackFill,
            { backgroundColor: color },
            widthStyle,
          ]}
        />
      </View>
      <Text style={[rta.starCount, { color: theme.secondaryText }]}>{count}</Text>
    </View>
  );
}

function RatingAnalytics({
  reviews,
  bookings,
  dark,
  theme,
}: {
  reviews: ReviewWithUser[];
  bookings: BookingWithAddOns[];
  dark: boolean;
  theme: any;
}) {
  const { t, tp } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const ratingChartW = ratingChartWidth(screenWidth);
  const bookingServiceMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of bookings) map.set(b.id, b.service_name_snapshot);
    return map;
  }, [bookings]);

  const stats = useMemo(() => {
    if (reviews.length === 0) return null;
    const avg  = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
    const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of reviews) {
      const star = Math.round(r.rating);
      if (star >= 1 && star <= 5) dist[star]!++;
    }
    return { avg, dist };
  }, [reviews]);

  const monthlyRatings = useMemo(() =>
    Array.from({ length: RATING_MONTHS }, (_, i) => {
      const d = monthsAgo(RATING_MONTHS - 1 - i);
      const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = monthName(d.getMonth(), 'short');
      const bucket = reviews.filter(r => r.created_at.startsWith(key));
      const avg    = bucket.length > 0 ? bucket.reduce((s, r) => s + r.rating, 0) / bucket.length : null;
      return { label, avg, count: bucket.length };
    }),
  [reviews]);

  const serviceRatings = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      // An anonymous review carries no booking, so it counts towards the
      // overall rating but not towards any one service: a per-service figure
      // could point at the only client who booked that service.
      if (!r.booking_id) continue;
      const name = bookingServiceMap.get(r.booking_id);
      if (!name) continue;
      const cur = map.get(name) ?? { sum: 0, count: 0 };
      map.set(name, { sum: cur.sum + r.rating, count: cur.count + 1 });
    }
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, avg: v.sum / v.count, count: v.count }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 4);
  }, [reviews, bookingServiceMap]);

  const trendAnim = useSharedValue(0);
  useEffect(() => {
    if (!stats) return;
    trendAnim.set(0);
    trendAnim.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [stats, trendAnim]);

  if (!stats) return null;

  // build trend path — skip months with no data
  const pts = monthlyRatings.map((m, j) => ({
    x: j === 0 ? 0 : (j / (RATING_MONTHS - 1)) * ratingChartW,
    y: m.avg !== null
      ? RATING_CHART_H - ((m.avg - 1) / 4) * (RATING_CHART_H - 10)
      : null,
  }));
  let trendPath = '';
  let firstPt   = true;
  for (const p of pts) {
    if (p.y === null) { firstPt = true; continue; }
    trendPath += `${firstPt ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
    firstPt = false;
  }
  const validPts = monthlyRatings.filter(m => m.avg !== null).length;
  // Approximate path length for a draw-on effect (Manhattan estimate is fine for a stroke reveal).
  const pathLen = pts.reduce((sum, p, j) => {
    if (j === 0 || p.y === null) return sum;
    const prev = pts[j - 1]!;
    if (prev.y === null) return sum;
    return sum + Math.hypot(p.x - prev.x, p.y - prev.y);
  }, 0) || 1;

  return (
    <DeckCard dark={dark} style={rta.panel}>
      <View style={rta.inner}>

        {/* Title */}
        <View style={rta.titleRow}>
          <Ionicons name="star" size={14} color={CHART.amber} />
          <Text style={[rta.heading, { color: theme.text }]}>{t('providerBusiness.analytics.ratingAnalytics')}</Text>
        </View>

        {/* Hero average */}
        <View style={rta.hero}>
          <Text style={[rta.avgBig, { color: CHART.amber }]}>{stats.avg.toFixed(1)}</Text>
          <View style={rta.starsRow}>
            {Array.from({ length: 5 }, (_, i) => {
              const full = i < Math.floor(stats.avg);
              const half = !full && i < stats.avg;
              return (
                <Ionicons
                  key={i}
                  name={full ? 'star' : half ? 'star-half' : 'star-outline'}
                  size={18}
                  color={CHART.amber}
                />
              );
            })}
          </View>
          <Text style={[rta.reviewCount, { color: theme.secondaryText }]}>
            {tp('providerBusiness.analytics.reviews', reviews.length)}
          </Text>
        </View>

        {/* Star distribution */}
        <View style={rta.distBlock}>
          {[5, 4, 3, 2, 1].map(star => (
            <StarDistRow
              key={star}
              star={star}
              count={stats.dist[star] ?? 0}
              total={reviews.length}
              dark={dark}
              theme={theme}
            />
          ))}
        </View>

        {/* Monthly trend line */}
        {validPts >= 2 && (
          <View style={rta.trendBlock}>
            <Text style={[rta.subheading, { color: theme.text }]}>{t('providerBusiness.analytics.ratingTrend')}</Text>
            <Svg width={ratingChartW} height={RATING_CHART_H + 4} style={{ marginTop: 10 }}>
              {/* dashed reference lines at 3★ and 4★ */}
              {[3, 4].map(v => {
                const y = RATING_CHART_H - ((v - 1) / 4) * (RATING_CHART_H - 10);
                return (
                  <SvgLine
                    key={v}
                    x1={0} y1={y} x2={ratingChartW} y2={y}
                    stroke={dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)'}
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                );
              })}
              <SvgLine
                x1={0} y1={RATING_CHART_H} x2={ratingChartW} y2={RATING_CHART_H}
                stroke={dark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)'}
                strokeWidth={1}
              />
              {trendPath ? (
                <AnimatedPath
                  d={trendPath}
                  stroke={CHART.amber}
                  strokeWidth={2.5}
                  length={pathLen}
                  anim={trendAnim}
                />
              ) : null}
              {pts.map((p, j) =>
                p.y !== null ? (
                  <SvgCircle key={j} cx={p.x} cy={p.y} r={4} fill={CHART.amber} />
                ) : null
              )}
            </Svg>
            <View style={rta.axisRow}>
              {monthlyRatings.map((m, j) =>
                j === 0 || j === Math.floor(RATING_MONTHS / 2) || j === RATING_MONTHS - 1 ? (
                  <Text key={j} style={[rta.axisLabel, { color: theme.secondaryText }]}>{m.label}</Text>
                ) : null
              )}
            </View>
          </View>
        )}

        {/* Per-service ratings */}
        {serviceRatings.length > 0 && (
          <View style={rta.svcBlock}>
            <Text style={[rta.subheading, { color: theme.text }]}>{t('providerBusiness.analytics.byService')}</Text>
            {serviceRatings.map((s, i) => {
              const SVC_COLORS = [accentColor(dark), CHART.blue, CHART.teal, CHART.green];
              const c = SVC_COLORS[i % SVC_COLORS.length]!;
              return (
                <View key={s.name} style={rta.svcRow}>
                  <Text style={[rta.svcName, { color: theme.text }]} numberOfLines={1}>{s.name}</Text>
                  <View style={rta.svcRight}>
                    <View style={rta.svcStars}>
                      {Array.from({ length: 5 }, (_, k) => (
                        <Ionicons key={k} name={k < Math.round(s.avg) ? 'star' : 'star-outline'} size={10} color={CHART.amber} />
                      ))}
                    </View>
                    <Text style={[rta.svcAvg, { color: c }]}>{s.avg.toFixed(1)}</Text>
                    <Text style={[rta.svcCnt, { color: theme.secondaryText }]}>({s.count})</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

      </View>
    </DeckCard>
  );
}

// draw-on stroke reveal via strokeDasharray/strokeDashoffset, matching the
// completion ring's technique instead of just cutting the path in statically
const AnimatedSvgPath = Animated.createAnimatedComponent(Path);

function AnimatedPath({
  d, stroke, strokeWidth, length, anim,
}: {
  d: string; stroke: string; strokeWidth: number; length: number; anim: SharedValue<number>;
}) {
  const drawProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - anim.get()) }));
  return (
    <AnimatedSvgPath
      d={d}
      stroke={stroke}
      strokeWidth={strokeWidth}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={`${length} ${length}`}
      animatedProps={drawProps}
    />
  );
}

const rta = StyleSheet.create({
  panel:          { marginBottom: 16 },
  inner:          { padding: 20, gap: 16 },
  titleRow:       { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heading:        { fontSize: 14, fontWeight: '700', letterSpacing: -0.2 },
  subheading:     { fontSize: 12, fontWeight: '700', letterSpacing: -0.1 },

  hero:           { alignItems: 'center', gap: 6, paddingVertical: 4 },
  avgBig:         { fontSize: 56, fontWeight: '900', letterSpacing: -2.5 },
  starsRow:       { flexDirection: 'row', gap: 4 },
  reviewCount:    { fontSize: 12, fontWeight: '500' },

  distBlock:      { gap: 9 },
  starRow:        { flexDirection: 'row', alignItems: 'center', gap: 8 },
  starLabelGroup: { flexDirection: 'row', gap: 1, width: 50, justifyContent: 'flex-end' },
  track:          { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill:      { height: 6, borderRadius: 3 },
  starCount:      { fontSize: 11, fontWeight: '500', width: 22, textAlign: 'right' },

  trendBlock:     { gap: 0 },
  axisRow:        { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisLabel:      { fontSize: 9, fontWeight: '500' },

  svcBlock:       { gap: 10 },
  svcRow:         { flexDirection: 'row', alignItems: 'center', gap: 8 },
  svcName:        { flex: 1, fontSize: 12, fontWeight: '600' },
  svcRight:       { flexDirection: 'row', alignItems: 'center', gap: 5 },
  svcStars:       { flexDirection: 'row', gap: 1 },
  svcAvg:         { fontSize: 13, fontWeight: '800', letterSpacing: -0.3 },
  svcCnt:         { fontSize: 10 },
});

// ── Service quadrant line charts ──────────────────────────────────────────────

// two cols inside card (padding 20) + gap 12; -1px guards against flexWrap
// rounding forcing a 3rd row
const quadWidth      = (screenWidth: number) => Math.floor((screenWidth - 92) / 2) - 1;
const quadChartWidth = (screenWidth: number) => quadWidth(screenWidth) - 24; // 12px padding each side of quadrant
const QUAD_CHART_H  = 72;
const QUAD_COLORS   = [CHART.blue, CHART.teal, CHART.green, CHART.amber, CHART.pink, CHART.plum];

function ServiceQuadrantCharts({
  bookings,
  dark,
  theme,
}: {
  bookings: BookingWithAddOns[];
  dark: boolean;
  theme: any;
}) {
  const { t } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const quadW = quadWidth(screenWidth);
  const quadChartW = quadChartWidth(screenWidth);
  const months = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const d = monthsAgo(5 - i);
        return {
          key:   `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
          label: monthName(d.getMonth(), 'short'),
        };
      }),
    []
  );

  const topServices = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bookings) {
      map.set(b.service_name_snapshot, (map.get(b.service_name_snapshot) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6) // 2 columns × 3 rows max
      .map(([name]) => name);
  }, [bookings]);

  const serviceData = useMemo(
    () =>
      topServices.map(name => ({
        name,
        monthly: months.map(m => ({
          label: m.label,
          count: bookings.filter(
            b => b.service_name_snapshot === name && monthKey(b.booking_date) === m.key
          ).length,
        })),
      })),
    [topServices, months, bookings]
  );

  if (topServices.length === 0) return null;

  return (
    <DeckCard dark={dark} style={quad.panel}>
      <View style={quad.inner}>
        <View style={quad.titleRow}>
          <Ionicons name="trending-up" size={14} color={accentColor(dark)} />
          <Text style={[quad.heading, { color: theme.text }]}>{t('providerBusiness.analytics.serviceTrends')}</Text>
          <View style={{ marginLeft: 'auto' }}>
            <LivePulse color={CHART.green} />
          </View>
        </View>
        <View style={quad.grid}>
          {serviceData.map((svc, i) => {
            const color   = QUAD_COLORS[i % QUAD_COLORS.length]!;
            const maxVal  = Math.max(...svc.monthly.map(m => m.count), 1);
            const pts     = svc.monthly.map((m, j) => ({
              x: j === 0 ? 0 : (j / (svc.monthly.length - 1)) * quadChartW,
              y: QUAD_CHART_H - (m.count / maxVal) * (QUAD_CHART_H - 6),
            }));
            const linePath = pts.map((p, j) => `${j === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const areaPath = `${linePath} L${pts[pts.length - 1]!.x.toFixed(1)},${QUAD_CHART_H} L0,${QUAD_CHART_H} Z`;
            const total    = svc.monthly.reduce((s, m) => s + m.count, 0);

            return (
              <Reveal key={svc.name} index={i} style={{ width: quadW }}>
                <View
                  style={[
                    quad.quadrant,
                    {
                      backgroundColor: dark ? color + '14' : color + '0D',
                      borderColor: color + '35',
                    },
                  ]}
                >
                  <Text style={[quad.svcName, { color: theme.text }]} numberOfLines={2}>
                    {svc.name}
                  </Text>
                  <Text style={[quad.totalCount, { color: color }]}>
                    {total}
                    <Text style={[quad.totalSuffix, { color: theme.secondaryText }]}> {t('providerBusiness.analytics.bookingsShort')}</Text>
                  </Text>
                  <Svg width={quadChartW} height={QUAD_CHART_H + 2} style={quad.chart}>
                    <SvgLine
                      x1={0} y1={QUAD_CHART_H} x2={quadChartW} y2={QUAD_CHART_H}
                      stroke={dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'}
                      strokeWidth={1}
                    />
                    <Path d={areaPath} fill={color + '28'} />
                    <Path
                      d={linePath}
                      stroke={color}
                      strokeWidth={2}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {pts.map((p, j) => (
                      <SvgCircle key={j} cx={p.x} cy={p.y} r={3} fill={color} />
                    ))}
                  </Svg>
                  <View style={quad.axisRow}>
                    <Text style={[quad.axisLabel, { color: theme.secondaryText }]}>
                      {svc.monthly[0]!.label}
                    </Text>
                    <Text style={[quad.axisLabel, { color: theme.secondaryText }]}>
                      {svc.monthly[svc.monthly.length - 1]!.label}
                    </Text>
                  </View>
                </View>
              </Reveal>
            );
          })}
        </View>
      </View>
    </DeckCard>
  );
}

const quad = StyleSheet.create({
  panel:       { marginBottom: 16 },
  inner:       { padding: 20, gap: 14 },
  titleRow:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heading:     { fontSize: 14, fontWeight: '700', letterSpacing: -0.2 },
  grid:        { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quadrant:    { padding: 12, borderRadius: 16, borderWidth: 1, gap: 2 },
  svcName:     { fontSize: 11, fontWeight: '700', lineHeight: 15 },
  totalCount:  { fontSize: 20, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
  totalSuffix: { fontSize: 10, fontWeight: '500' },
  chart:       { marginTop: 6 },
  axisRow:     { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
  axisLabel:   { fontSize: 9, fontWeight: '500' },
});

// ── Range pill (sliding indicator) ────────────────────────────────────────────

type Range = AnalyticsRange;
const RANGES: { key: Range; label: string }[] = [
  { key: '7d',  label: '7d'  },
  { key: '30d', label: '30d' },
  { key: '90d', label: '90d' },
  { key: 'all', get label() { return tr('common.all'); } },
];

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ProviderAnalyticsScreen({ navigation }: any) {
  const { theme, isDarkMode: dark } = useTheme();
  const { t, tp } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const accent = accentColor(dark);
  const rangeOptions = useMemo(
    () => RANGES.map(r => (r.key === 'all' ? { ...r, label: t('providerBusiness.analytics.rangeAll') } : r)),
    [t],
  );
  const [bookings, setBookings]         = useState<BookingWithAddOns[]>([]);
  // Paid tips (pounds) by booking id; added into revenue on top of the price.
  const [tips, setTips]                 = useState<ReadonlyMap<string, number>>(new Map());
  const [reviews, setReviews]           = useState<ReviewWithUser[]>([]);
  const [followerCount, setFollowerCount] = useState(0);
  // Clients served in the period who'd already had a completed booking with
  // this provider before it started — what makes a client "returning".
  const [seenBefore, setSeenBefore]     = useState<ReadonlySet<string>>(new Set());
  const [refreshing, setRefreshing]     = useState(false);
  const [range, setRange]               = useState<Range>('30d');
  // Which bar the provider has tapped to read; null falls back to the biggest
  // bar so the readout always shows something meaningful. Reset when the range
  // changes, since the buckets are then a different shape.
  const [selectedBar, setSelectedBar]   = useState<number | null>(null);
  useEffect(() => { setSelectedBar(null); }, [range]);

  const fetchBookingsForRange = useCallback(async () => {
    try {
      // The default dashboard and six-month chart need only a bounded recent
      // window. Fetch lifetime history only when the provider explicitly
      // selects All; long-tenured accounts should not pay that cost on entry.
      const sinceDays = range === 'all' ? Infinity : 210;
      const since = range === 'all' ? null : dateToYMD(new Date(Date.now() - sinceDays * 86_400_000));
      const [nextBookings, nextTips] = await Promise.all([
        getProviderBookings(sinceDays),
        // Tips are extra: if they fail to load, revenue still shows without them.
        getProviderTipsByBooking(since).catch(() => new Map<string, number>()),
      ]);
      setBookings(nextBookings);
      setTips(nextTips);
    } catch {}
  }, [range]);

  const fetchSupportingMetrics = useCallback(async () => {
    try {
      const [r, fc] = await Promise.all([
        getMyProviderReviews(),
        // Not a count of bookmarks rows: RLS shows a provider only their own
        // saves, which read as 0. The server function counts every client.
        getMyProviderSaverCount(),
      ]);
      setReviews(r);
      setFollowerCount(fc);
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => {
    void fetchBookingsForRange();
  }, [fetchBookingsForRange]));
  useFocusEffect(useCallback(() => {
    void fetchSupportingMetrics();
  }, [fetchSupportingMetrics]));

  const onRefresh = useCallback(async () => {
    // Pull-to-refresh asks for the latest, not the short read cache.
    forgetCachedReads();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setRefreshing(true);
    await Promise.all([fetchBookingsForRange(), fetchSupportingMetrics()]);
    setRefreshing(false);
  }, [fetchBookingsForRange, fetchSupportingMetrics]);

  // Everything below is derived from the selected range and one date string,
  // so the headline, the tiles, the comparison and the bars can't disagree.
  const today = dateToYMD(new Date());
  const period = useMemo(() => currentWindow(range, today), [range, today]);
  const prevPeriod = useMemo(() => previousWindow(range, today), [range, today]);

  // Bookings from the start of the range onwards. Upcoming ones stay in so the
  // lists and the Pending count still show what's coming; the figures that
  // only make sense for the past cap at today below.
  const inRange = useMemo(
    () => (period ? bookings.filter(b => b.booking_date >= period.start) : bookings),
    [bookings, period],
  );

  const kpi = useMemo(() => {
    const completed  = inRange.filter(b => b.status === 'completed');
    const revenue    = totalForBookings(completed, tips);
    const tipTotal   = tipsForBookings(completed, tips);
    const pending    = inRange.filter(b => b.status === 'pending').length;
    const cancelled  = inRange.filter(b => b.status === 'cancelled').length;
    const noShow     = inRange.filter(b => b.status === 'no_show').length;
    const total      = inRange.length;
    // Completion rate is over appointments whose day has come — an upcoming
    // booking hasn't had the chance to complete yet.
    const due        = inRange.filter(b => b.booking_date <= today).length;
    const cRate      = due > 0 ? completed.length / due : 0;

    // Compared with the equal-length period just before the selected one.
    const prevRevenue = prevPeriod
      ? totalForBookings(bookings.filter(b => b.status === 'completed' && inWindow(b.booking_date, prevPeriod)), tips)
      : 0;
    const delta = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : null;

    return { revenue, tipTotal, pending, cancelled, noShow, total, cRate, prevRevenue, delta };
  }, [inRange, bookings, prevPeriod, today, tips]);

  // Bars tile the selected range, so they add up to the headline revenue.
  const chartData = useMemo(() => {
    const completed = bookings.filter(b => b.status === 'completed');
    const earliest = completed.reduce<string | null>(
      (min, b) => (min === null || b.booking_date < min ? b.booking_date : min),
      null,
    );
    return chartBuckets(range, today, earliest).map(bucket => {
      const bs = completed.filter(b => inWindow(b.booking_date, bucket));
      return { label: bucket.label, revenue: totalForBookings(bs, tips), bookings: bs.length };
    });
  }, [bookings, range, today, tips]);

  const chartBars = useMemo(() => chartData.map(d => ({ label: d.label, value: d.revenue })), [chartData]);

  // The reviews tile follows the range too, like every other figure up here.
  const reviewsInRange = useMemo(
    () => (period ? reviews.filter(r => inWindow(dateToYMD(new Date(r.created_at)), period)) : reviews),
    [reviews, period],
  );

  // The bar the readout describes: the tapped one, or the biggest by default.
  const maxBarIndex = useMemo(() => {
    let idx = 0, max = -Infinity;
    chartData.forEach((d, i) => { if (d.revenue > max) { max = d.revenue; idx = i; } });
    return idx;
  }, [chartData]);
  const selectedIndex =
    selectedBar !== null && selectedBar < chartData.length ? selectedBar : maxBarIndex;
  const selectedBucket = chartData[selectedIndex];

  // Plain-English read of the period, straight from the real bookings.
  const insightText = useMemo(
    () => buildInsight(range, inRange, chartData, kpi.noShow),
    [range, inRange, chartData, kpi.noShow],
  );

  // Sections that render nothing when empty; used to keep their labels from
  // sitting over a blank space.
  const hasCompletedInRange = useMemo(() => inRange.some(b => b.status === 'completed'), [inRange]);

  // Hours worked and who was served: completed appointments in the period.
  const completedInRange = useMemo(() => inRange.filter(b => b.status === 'completed'), [inRange]);
  const hoursWorked = useMemo(() => hoursFromMinutes(minutesWorked(completedInRange)), [completedInRange]);
  // Sorted and joined so the lookup below re-runs only when the set of
  // clients actually changes, not on every new array of the same bookings.
  const servedKey = useMemo(
    () => Array.from(new Set(completedInRange.map(b => b.user_id))).sort().join(','),
    [completedInRange],
  );
  const periodStart = period?.start ?? null;
  useEffect(() => {
    // "All" has no before; returning then means came back within it.
    if (!periodStart || !servedKey) { setSeenBefore(new Set()); return; }
    let cancelled = false;
    getMyClientsSeenBefore(servedKey.split(','), periodStart)
      .then(ids => { if (!cancelled) setSeenBefore(ids); })
      // Without it, clients who only came back across the period edge read as
      // new; the rest of the screen is unaffected.
      .catch(() => { if (!cancelled) setSeenBefore(new Set()); });
    return () => { cancelled = true; };
  }, [servedKey, periodStart]);
  const mix = useMemo(() => clientMix(completedInRange, seenBefore), [completedInRange, seenBefore]);

  const momDelta = kpi.delta ?? 0;
  const momColor = momDelta >= 0 ? CHART.green : CHART.pink;
  const momSign  = momDelta >= 0 ? '+' : '';
  const compareLabel = previousPeriodLabel(range);

  return (
    <ThemedBackground style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 60 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />
          }
        >

          <AnalyticsHeader title={t('providerBusiness.analytics.title')} onBack={() => navigation.goBack()} dark={dark} theme={theme} />

          {/* ── Range selector + payouts shortcut ── */}
          <View style={main.rangeArea}>
            <RangeSelector options={rangeOptions} range={range} onChange={setRange} dark={dark} theme={theme} />
            <PressScale
              onPress={() => navigation.navigate('Payments')}
              haptic="light"
              style={[main.historyBtn, { backgroundColor: dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)' }]}
            >
              <Ionicons name="wallet-outline" size={20} color={theme.secondaryText} />
            </PressScale>
          </View>

          <View style={main.body}>

            {/* ── Hero revenue card ── */}
            <Reveal index={0}>
              <DeckCard dark={dark} style={heroText.panel}>
                <HeroGradient dark={dark} accent={accent} />
                <View style={heroText.inner}>
                  <View style={main.heroTop}>
                    <View>
                      <Text style={[heroText.label, { color: theme.secondaryText }]}>
                        {t('providerBusiness.analytics.totalRevenue')}
                      </Text>
                      <AnimatedNumber
                        value={kpi.revenue}
                        prefix="£"
                        style={[heroText.value, { color: theme.text }]}
                      />
                    </View>
                    {kpi.delta !== null && (
                      <View style={[main.momBadge, { backgroundColor: momColor + '20' }]}>
                        <Ionicons
                          name={momDelta >= 0 ? 'trending-up' : 'trending-down'}
                          size={14}
                          color={momColor}
                        />
                        <Text style={[main.momTxt, { color: momColor }]}>
                          {momSign}{momDelta.toFixed(1)}%
                        </Text>
                      </View>
                    )}
                  </View>
                  {compareLabel && (
                    <Text style={[heroText.sub, { color: theme.secondaryText }]}>
                      {t('providerBusiness.analytics.versus', { amount: `£${kpi.prevRevenue.toFixed(0)}`, period: compareLabel })}
                    </Text>
                  )}
                  {kpi.tipTotal > 0 && (
                    <Text style={[heroText.sub, { color: theme.secondaryText }]}>
                      {tr('providerBusiness.ui.includesTips', { amount: fmtGBP(kpi.tipTotal) })}
                    </Text>
                  )}

                  {/* Labeled bar chart with a tap-to-read value */}
                  <View style={{ marginTop: 20 }}>
                    <View style={heroText.chartHead}>
                      <Text style={[heroText.chartHeadK, { color: theme.secondaryText }]}>
                        {t(REVENUE_BY_KEYS[bucketOf(range)])}
                      </Text>
                      {selectedBucket && (
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={[heroText.roLabel, { color: theme.secondaryText }]}>{selectedBucket.label}</Text>
                          <Text style={[heroText.roVal, { color: accent }]}>{fmtGBP(selectedBucket.revenue)}</Text>
                          <Text style={[heroText.roSub, { color: theme.secondaryText }]}>
                            {tp('providerBusiness.analytics.bookingCount', selectedBucket.bookings)}
                          </Text>
                        </View>
                      )}
                    </View>
                    <BarChart
                      key={`${range}-${chartData.length}`}
                      data={chartBars}
                      dark={dark}
                      theme={theme}
                      accent={accent}
                      selectedIndex={selectedIndex}
                      onSelect={setSelectedBar}
                    />
                    <Text style={[heroText.chartHint, { color: theme.secondaryText }]}>
                      {t('providerBusiness.analytics.tapBar')}
                    </Text>
                  </View>
                </View>
              </DeckCard>
            </Reveal>

            {/* ── Plain-English insight ── */}
            {insightText && (
              <Reveal index={1}>
                <InsightStrip text={insightText} dark={dark} theme={theme} accent={accent} />
              </Reveal>
            )}

            {/* ── At a glance ── */}
            <SectionLabel theme={theme}>{t('providerBusiness.analytics.atAGlance')}</SectionLabel>
            <View style={main.tileGrid}>
              {([
                { id: 'bookings', label: t('providerBusiness.analytics.tile.bookings'), value: kpi.total,                                                                                              icon: 'calendar',       color: CHART.blue },
                { id: 'completed', label: t('providerBusiness.analytics.completed'), value: completedInRange.length,                                                                                 icon: 'checkmark-done', color: CHART.green },
                { id: 'hours', label: t('providerBusiness.analytics.tile.hoursWorked'), value: hoursWorked,                                                                                       icon: 'hourglass',      color: CHART.teal },
                { id: 'clients', label: t('providerBusiness.analytics.tile.clientsServed'), value: mix.served,                                                                                    icon: 'people',         color: CHART.blue },
                { id: 'saved', label: t('providerBusiness.analytics.tile.saved'), value: followerCount,                                                                                           icon: 'bookmark',       color: accent },
                { id: 'pending', label: t('providerBusiness.analytics.pending'), value: kpi.pending,                                                                                             icon: 'time',           color: CHART.amber },
                { id: 'noShows', label: t('providerBusiness.analytics.tile.noShows'), value: kpi.noShow,                                                                                              icon: 'alert-circle',   color: CHART.pink },
                {
                  id: 'reviews',
                  label: reviewsInRange.length > 0 ? tp('providerBusiness.analytics.reviews', reviewsInRange.length) : t('providerBusiness.analytics.tile.noReviews'),
                  value: reviewsInRange.length > 0 ? parseFloat((reviewsInRange.reduce((s, r) => s + r.rating, 0) / reviewsInRange.length).toFixed(1)) : 0,
                  icon: 'star', color: CHART.amber,
                },
                { id: 'cancelled', label: t('providerBusiness.analytics.cancelled'), value: kpi.cancelled,                                                                                           icon: 'close-circle',   color: CHART.plum },
              ] as { id: string; label: string; value: number; sub?: string; icon: IoniconName; color: string }[]).map((tile, i) => (
                <Reveal key={tile.id} index={i + 1} style={{ width: tileWidth(screenWidth) }}>
                  <StatTile
                    label={tile.label}
                    value={tile.value}
                    sub={tile.sub}
                    icon={tile.icon}
                    color={tile.color}
                    dark={dark}
                    theme={theme}
                  />
                </Reveal>
              ))}
            </View>

            {/* ── Your clients: new vs returning ── */}
            {mix.served > 0 && (
              <>
                <SectionLabel theme={theme}>{t('providerBusiness.analytics.yourClients')}</SectionLabel>
                <Reveal index={9}>
                  <ClientMixCard mix={mix} dark={dark} theme={theme} />
                </Reveal>
              </>
            )}

            {/* ── Where your money comes from ── */}
            {hasCompletedInRange && (
              <>
                <SectionLabel theme={theme}>{t('providerBusiness.analytics.moneyFrom')}</SectionLabel>
                <Reveal index={9}>
                  <TopServices bookings={inRange} dark={dark} theme={theme} />
                </Reveal>
              </>
            )}

            {/* ── Performance ── */}
            <SectionLabel theme={theme}>{t('providerBusiness.analytics.performance')}</SectionLabel>
            <Reveal index={8}>
              <CompletionRing rate={kpi.cRate} dark={dark} theme={theme} />
            </Reveal>
            {bookings.length > 0 && (
              <Reveal index={10}>
                <ServiceQuadrantCharts bookings={bookings} dark={dark} theme={theme} />
              </Reveal>
            )}

            {/* ── Reputation ── */}
            {reviews.length > 0 && (
              <>
                <SectionLabel theme={theme}>{t('providerBusiness.analytics.reputation')}</SectionLabel>
                <Reveal index={11}>
                  <RatingAnalytics reviews={reviews} bookings={bookings} dark={dark} theme={theme} />
                </Reveal>
              </>
            )}

            {/* ── Recent activity ── */}
            {inRange.length > 0 && (
              <>
                <SectionLabel theme={theme}>{t('providerBusiness.analytics.recentActivity')}</SectionLabel>
                <Reveal index={12}>
                  <RecentStream
                    bookings={inRange}
                    dark={dark}
                    theme={theme}
                    onPress={b =>
                      navigation.navigate('BookingDetail', { bookingId: b.id, booking: mapDbBookingToConfirmed(b) })
                    }
                  />
                </Reveal>
              </>
            )}

          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedBackground>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const main = StyleSheet.create({
  rangeArea:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 8, marginBottom: 20 },
  historyBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },

  body:       { paddingHorizontal: 20, gap: 12 },

  heroTop:    { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  momBadge:   { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  momTxt:     { fontSize: 12, fontWeight: '700' },

  tileGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
