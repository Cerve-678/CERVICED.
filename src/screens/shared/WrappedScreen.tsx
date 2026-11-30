// CERVICED Wrapped: the signed-in person's year, from their completed
// appointments. One screen for both sides — `side` picks whose year it is
// (a client's own bookings, or everything a provider completed) and which
// figures are shown. The numbers come from features/wrapped/wrappedSummary.ts.
//
// PARKED (owner, 2026-11-30): no row opens this yet. Until it's designed,
// clients see a "Building…" row in Notification settings that opens a pop-up.
// To bring it back, navigate to 'Wrapped' with { side } from an entry row.
//
// Deliberately plain for now: a hero line and a grid of cards. The look is
// to be designed properly later; the counting underneath is meant to stay.
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { ThemedBackground } from '../../components/ThemedBackground';
import { useTheme } from '../../contexts/ThemeContext';
import { SERVICE_LABEL_KEYS } from '../../features/home/ServiceButton';
import { buildWrapped, wrappedHours, type WrappedSummary } from '../../features/wrapped/wrappedSummary';
import { useTranslation } from '../../i18n';
import { getMyProviderWrappedBookings, getMyWrappedBookings } from '../../services/databaseService';
import { dayName, monthName } from '../../utils/dateUtils';
import { reportError } from '../../utils/logger';

export type WrappedSide = 'client' | 'provider';

interface Props {
  navigation: { goBack: () => void };
  route: { params?: { side?: WrappedSide } };
}

interface Card {
  key: string;
  label: string;
  value: string;
  detail?: string;
  /** Names get a full-width card; bare numbers sit two to a row. */
  wide: boolean;
}

export default function WrappedScreen({ navigation, route }: Props) {
  const side: WrappedSide = route.params?.side === 'provider' ? 'provider' : 'client';
  const { palette: P, isDarkMode, theme } = useTheme();
  const { t, tp } = useTranslation();
  const insets = useSafeAreaInsets();
  const [summary, setSummary] = useState<WrappedSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const loadId = useRef(0);

  // Read once per mount: today decides which year this is.
  const [year] = useState(() => new Date().getFullYear());
  const secondary = isDarkMode ? P.accentText : P.sub;

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setFailed(false);
    try {
      const rows = side === 'provider'
        ? await getMyProviderWrappedBookings(year)
        : await getMyWrappedBookings(year);
      if (id === loadId.current) setSummary(buildWrapped(rows, year));
    } catch (error) {
      reportError(error, 'WrappedScreen.load');
      if (id === loadId.current) setFailed(true);
    }
  }, [side, year]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const cards = useMemo<Card[]>(() => {
    if (!summary || summary.appointments === 0) return [];
    const list: Card[] = [];
    const hours = wrappedHours(summary.minutes);
    const month = summary.busiestMonth;
    const categoryKey = summary.topCategory ? SERVICE_LABEL_KEYS[summary.topCategory.name] : undefined;

    if (side === 'client') {
      list.push({ key: 'appointments', label: t('wrapped.client.appointments'), value: String(summary.appointments), wide: false });
      if (hours > 0) list.push({ key: 'hours', label: t('wrapped.client.hours'), value: String(hours), wide: false });
      list.push({ key: 'providers', label: t('wrapped.client.providers'), value: String(summary.providers), wide: false });
      if (summary.topProvider) {
        list.push({ key: 'topProvider', label: t('wrapped.client.topProvider'), value: summary.topProvider.name, detail: tp('wrapped.visits', summary.topProvider.count), wide: true });
      }
      if (summary.topService) {
        list.push({ key: 'topService', label: t('wrapped.client.topService'), value: summary.topService.name, detail: tp('wrapped.booked', summary.topService.count), wide: true });
      }
      if (summary.topCategory && categoryKey) {
        list.push({ key: 'topCategory', label: t('wrapped.client.topCategory'), value: t(categoryKey), detail: tp('wrapped.appointmentCount', summary.topCategory.count), wide: true });
      }
      if (month) {
        list.push({ key: 'busiestMonth', label: t('wrapped.client.busiestMonth'), value: monthName(month.month), detail: tp('wrapped.appointmentCount', month.count), wide: true });
      }
    } else {
      list.push({ key: 'appointments', label: t('wrapped.provider.appointments'), value: String(summary.appointments), wide: false });
      if (hours > 0) list.push({ key: 'hours', label: t('wrapped.provider.hours'), value: String(hours), wide: false });
      list.push({ key: 'clients', label: t('wrapped.provider.clients'), value: String(summary.clients), wide: false });
      list.push({ key: 'returning', label: t('wrapped.provider.returning'), value: String(summary.returningClients), wide: false });
      if (summary.topService) {
        list.push({ key: 'topService', label: t('wrapped.provider.topService'), value: summary.topService.name, detail: tp('wrapped.booked', summary.topService.count), wide: true });
      }
      if (month) {
        list.push({ key: 'busiestMonth', label: t('wrapped.provider.busiestMonth'), value: monthName(month.month), detail: tp('wrapped.appointmentCount', month.count), wide: true });
      }
      if (summary.busiestWeekday) {
        list.push({ key: 'busiestDay', label: t('wrapped.provider.busiestDay'), value: dayName(summary.busiestWeekday.day), detail: tp('wrapped.appointmentCount', summary.busiestWeekday.count), wide: true });
      }
    }
    return list;
  }, [summary, side, t, tp]);

  const soFar = useMemo(() => {
    const now = new Date();
    return now.getFullYear() === year && !(now.getMonth() === 11 && now.getDate() === 31);
  }, [year]);

  return (
    <ThemedBackground style={styles.bg}>
      <FocusAwareStatusBar barStyle={theme.statusBar} />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.nav}>
          <TouchableOpacity
            style={[styles.back, { backgroundColor: P.surface }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }}
            activeOpacity={0.5}
            accessibilityRole="button"
            accessibilityLabel={t('wrapped.back')}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d="M15 5l-7 7 7 7" stroke={P.accent} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </TouchableOpacity>
          <Text style={[styles.title, { color: P.accent }]}>{t('wrapped.title')}</Text>
        </View>

        <View style={styles.hero}>
          <Text style={[styles.heroYear, { color: P.text }]}>
            {soFar ? t('wrapped.yearSoFar', { year }) : t('wrapped.year', { year })}
          </Text>
          <Text style={[styles.heroSub, { color: secondary }]}>{t('wrapped.private')}</Text>
        </View>

        {!summary && !failed && (
          <View style={styles.state}><ActivityIndicator color={P.accent} /></View>
        )}

        {!summary && failed && (
          <View style={styles.state}>
            <Text style={[styles.stateText, { color: P.text }]}>{t('wrapped.loadFailed')}</Text>
            <TouchableOpacity
              style={[styles.retry, { backgroundColor: P.accent }]}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); load(); }}
              activeOpacity={0.75}
            >
              <Text style={[styles.retryText, { color: P.onAccent }]}>{t('wrapped.retry')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {summary && cards.length === 0 && (
          <View style={styles.state}>
            <Text style={[styles.stateText, { color: secondary }]}>
              {side === 'provider' ? t('wrapped.empty.provider') : t('wrapped.empty.client')}
            </Text>
          </View>
        )}

        {cards.length > 0 && (
          <>
            <View style={styles.grid}>
              {cards.map((card) => (
                <View
                  key={card.key}
                  style={[styles.card, card.wide ? styles.cardWide : styles.cardHalf, { backgroundColor: P.card, borderColor: P.border }]}
                  accessible
                  accessibilityLabel={[card.label, card.value, card.detail].filter(Boolean).join(', ')}
                >
                  <Text style={[styles.cardLabel, { color: secondary }]}>{card.label.toUpperCase()}</Text>
                  <Text
                    style={[card.wide ? styles.cardName : styles.cardNumber, { color: P.text }]}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {card.value}
                  </Text>
                  {!!card.detail && <Text style={[styles.cardDetail, { color: secondary }]}>{card.detail}</Text>}
                </View>
              ))}
            </View>
            <Text style={[styles.footer, { color: secondary }]}>{t('wrapped.footer')}</Text>
          </>
        )}
      </ScrollView>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 24 },
  hero: { paddingHorizontal: 20, marginTop: 22, marginBottom: 18 },
  heroYear: { fontFamily: 'Prata-Regular', fontSize: 34, lineHeight: 44 },
  heroSub: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  state: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32, gap: 16 },
  stateText: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  retry: { borderRadius: 14, paddingHorizontal: 24, paddingVertical: 12 },
  retryText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 16, rowGap: 12 },
  card: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 16 },
  cardHalf: { width: '48.5%' },
  cardWide: { width: '100%' },
  cardLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  cardNumber: { fontFamily: 'BakbakOne-Regular', fontSize: 40, lineHeight: 48, marginTop: 6 },
  cardName: { fontFamily: 'Prata-Regular', fontSize: 24, lineHeight: 32, marginTop: 6 },
  cardDetail: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  footer: { fontSize: 12, fontWeight: '500', textAlign: 'center', marginTop: 20, paddingHorizontal: 32 },
});
