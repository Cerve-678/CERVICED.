import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, RefreshControl, ScrollView, SectionList, StatusBar, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemedBackground } from '../../components/ThemedBackground';
import { getAdminLive } from '../../services/databaseService';
import { formatCount, updatedLabel } from '../../features/admin/dashboardPresentation';
import {
  LIVE_FILTERS, LIVE_PERIODS, LIVE_REFRESH_MS, filterLiveEvents, groupLiveEventsByDay, liveAmount, liveEventLine,
  liveSince, liveTodayNote, liveTodayValue, type LiveFilter,
} from '../../features/admin/livePresentation';
import type { AdminLive, AdminLiveDays, AdminLiveEvent, AdminLiveTone } from '../../types/adminLive';
import { logger } from '../../utils/logger';

// ── Admin → Live ───────────────────────────────────────────────────────────
// What is happening across CERVICED as it happens: what needs the owner,
// today against last week, and every payment, booking, email, sign-up and
// more, newest first. It asks again every minute while it's on screen. All
// of it comes from admin_live(), which refuses anyone who isn't an admin; the
// same list feeds the owner's private "CERVICED live" page. No client names,
// emails or message text. Internal tool, so its copy is English only.

type Palette = ReturnType<typeof useTheme>['palette'];

function toneColors(isDarkMode: boolean, P: Palette): Record<AdminLiveTone, string> {
  return isDarkMode
    ? { bad: '#E05050', warn: '#E0A030', good: '#0CA30C', info: P.sub }
    : { bad: '#C0392B', warn: '#B8860B', good: '#0CA30C', info: P.sub };
}

export default function AdminLiveScreen({ navigation }: any) {
  const { theme, isDarkMode, palette: P } = useTheme();
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState<AdminLiveDays>(7);
  const [filter, setFilter] = useState<LiveFilter>('all');
  const [data, setData] = useState<AdminLive | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  // A slow answer for an old period must not overwrite the one asked for since.
  const requestRef = useRef(0);

  const load = useCallback(async (period: AdminLiveDays) => {
    const id = ++requestRef.current;
    try {
      const live = await getAdminLive(period);
      if (id !== requestRef.current) return;
      setData(live);
      setLoadError(false);
      setNow(new Date());
    } catch (err) {
      logger.error('[AdminLive] feed failed to load:', err);
      if (id === requestRef.current) setLoadError(true);
    }
  }, []);

  useEffect(() => { void load(days); }, [load, days]);

  // Ask again every minute, only while this screen is showing and the app is open.
  useFocusEffect(useCallback(() => {
    const tick = () => { if (AppState.currentState === 'active') void load(days); };
    const timer = setInterval(tick, LIVE_REFRESH_MS);
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void load(days); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [load, days]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(days);
    setRefreshing(false);
  }, [load, days]);

  const colors = toneColors(isDarkMode, P);
  const sections = useMemo(
    () => (data ? groupLiveEventsByDay(filterLiveEvents(data.events, filter), now) : []),
    [data, filter, now],
  );
  const latest = data?.events[0] ?? null;
  const card = [styles.card, { backgroundColor: P.card, borderColor: P.border }];

  const header = (
    <View>
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Text style={[styles.backArrow, { color: P.text }]}>{'←'}</Text>
      </TouchableOpacity>
      <Text style={[styles.title, { color: P.text }]}>LIVE</Text>
      <Text style={[styles.subtitle, { color: P.sub }]}>
        Everything happening on CERVICED, newest first. Checks again every minute while it's open.
      </Text>

      <View style={styles.chips}>
        {LIVE_PERIODS.map(p => {
          const selected = days === p.days;
          return (
            <TouchableOpacity
              key={p.days}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); setDays(p.days); }}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.chip, { backgroundColor: selected ? P.accent : P.card, borderColor: P.border }]}
            >
              <Text style={[styles.chipLabel, { color: selected ? P.onAccent : P.accentText }]}>{p.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loadError && !data ? (
        <View style={card}>
          <Text style={[styles.body, { color: P.text }]}>Couldn't load what's happening.</Text>
          <TouchableOpacity onPress={() => void load(days)} activeOpacity={0.7} style={{ marginTop: 8 }}>
            <Text style={{ color: P.accentText, fontWeight: '600' }}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : !data ? (
        <ActivityIndicator color={P.accent} style={{ marginTop: 32 }} />
      ) : (
        <>
          {latest && (
            <Text style={[styles.small, { color: P.sub, marginBottom: 12 }]}>
              Last thing that happened: <Text style={{ color: P.text, fontWeight: '700' }}>{latest.what}</Text>, {liveSince(latest.at, now).toLowerCase()}
            </Text>
          )}

          {/* ── Needs you ────────────────────────────────────────────── */}
          <Text style={[styles.section, { color: P.sub }]}>NEEDS YOU</Text>
          <View style={card}>
            {data.needs.length === 0 ? (
              <View style={styles.row}>
                <Ionicons name="checkmark-circle" size={20} color={colors.good} />
                <Text style={[styles.body, { color: P.text, flex: 1 }]}>Nothing needs you right now.</Text>
              </View>
            ) : data.needs.map((need, i) => (
              <View key={need.what}>
                {i > 0 && <View style={[styles.sep, { backgroundColor: P.sep }]} />}
                <View style={styles.row}>
                  <Ionicons name={need.tone === 'bad' ? 'alert-circle' : 'warning'} size={20} color={colors[need.tone]} />
                  <Text style={[styles.body, { color: P.text, flex: 1 }]}>{need.what}</Text>
                  <Text style={[styles.amount, { color: P.text }]}>{formatCount(need.n)}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* ── Today ────────────────────────────────────────────────── */}
          <Text style={[styles.section, { color: P.sub }]}>TODAY</Text>
          <View style={styles.grid}>
            {data.today.map(t => (
              <View key={t.metric} style={[styles.tile, { backgroundColor: P.card, borderColor: P.border }]}>
                <Text style={[styles.small, { color: P.sub }]}>{t.metric}</Text>
                <Text style={[styles.tileValue, { color: P.text }]}>{liveTodayValue(t)}</Text>
                <Text style={[styles.tileNote, { color: P.sub }]}>{liveTodayNote(t)}</Text>
              </View>
            ))}
          </View>

          {/* ── Filters ──────────────────────────────────────────────── */}
          <Text style={[styles.section, { color: P.sub, marginTop: 8 }]}>WHAT'S HAPPENING</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {LIVE_FILTERS.map(f => {
              const selected = filter === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => { Haptics.selectionAsync().catch(() => {}); setFilter(f.key); }}
                  activeOpacity={0.7}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={[styles.pill, { backgroundColor: selected ? P.accent : P.card, borderColor: P.border }]}
                >
                  <Text style={[styles.pillText, { color: selected ? P.onAccent : P.accentText }]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {sections.length === 0 && (
            <Text style={[styles.small, { color: P.sub, marginVertical: 16 }]}>
              {filter === 'problems' ? 'No problems in this period.' : 'Nothing here in this period.'}
            </Text>
          )}
        </>
      )}
    </View>
  );

  return (
    <ThemedBackground style={{ flex: 1 }}>
      <StatusBar barStyle={theme.statusBar} />
      <SectionList
        sections={sections}
        keyExtractor={item => item.key}
        stickySectionHeadersEnabled={false}
        initialNumToRender={20}
        windowSize={7}
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40, paddingHorizontal: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={P.accent} />}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => (
          <Text style={[styles.day, { color: P.sub }]}>{section.title.toUpperCase()}</Text>
        )}
        renderItem={({ item }) => <EventRow P={P} event={item.event} color={colors[item.event.tone]} now={now} />}
        ListFooterComponent={data ? (
          <Text style={[styles.footnote, { color: P.sub }]}>
            {[updatedLabel(data.generated_at), 'Pull down to check now.'].filter(Boolean).join('. ')}
          </Text>
        ) : undefined}
      />
    </ThemedBackground>
  );
}

const EventRow = React.memo(function EventRow({ P, event, color, now }: {
  P: Palette; event: AdminLiveEvent; color: string; now: Date;
}) {
  const line = liveEventLine(event);
  const amount = liveAmount(event.amount);
  return (
    <View
      style={[styles.event, { borderBottomColor: P.sep }]}
      accessible
      accessibilityLabel={[event.what, line, amount, liveSince(event.at, now)].filter(Boolean).join(', ')}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.what, { color: P.text }]}>{event.what}</Text>
        {!!line && <Text style={[styles.small, { color: P.sub }]} numberOfLines={2}>{line}</Text>}
      </View>
      <View style={styles.right}>
        {!!amount && <Text style={[styles.eventAmount, { color: P.text }]}>{amount}</Text>}
        <Text style={[styles.when, { color: P.sub }]}>{liveSince(event.at, now)}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  backBtn: { width: 44, height: 44, justifyContent: 'center', marginLeft: -4 },
  backArrow: { fontSize: 24 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 32, letterSpacing: 1, marginTop: 4 },
  subtitle: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 18 },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chip: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  chipLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 12, letterSpacing: 1.5 },
  section: { fontFamily: 'BakbakOne-Regular', fontSize: 11, letterSpacing: 2, marginTop: 6, marginBottom: 10 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 8, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  tile: { width: '48%', flexGrow: 1, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 4 },
  tileValue: { fontSize: 24, fontWeight: '700' },
  tileNote: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12, lineHeight: 16 },
  amount: { fontSize: 17, fontWeight: '700' },
  body: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, lineHeight: 20 },
  small: { fontFamily: 'Jura-VariableFont_wght', fontSize: 13, lineHeight: 18 },
  sep: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  filters: { gap: 8, paddingBottom: 8 },
  pill: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  pillText: { fontFamily: 'BakbakOne-Regular', fontSize: 11, letterSpacing: 1 },
  day: { fontFamily: 'BakbakOne-Regular', fontSize: 11, letterSpacing: 2, marginTop: 16, marginBottom: 4 },
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  what: { fontFamily: 'Jura-VariableFont_wght', fontSize: 15, lineHeight: 20, fontWeight: '700' },
  right: { alignItems: 'flex-end', gap: 2 },
  eventAmount: { fontSize: 15, fontWeight: '700' },
  when: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12 },
  footnote: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12, textAlign: 'center', marginTop: 16 },
});
