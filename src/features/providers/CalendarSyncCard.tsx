// src/features/providers/CalendarSyncCard.tsx
// Calendar Sync for a full provider, on Scheduling & Availability: one button
// that puts their CERVICED bookings into a calendar on their phone (iCloud,
// Google, Outlook, or a new "CERVICED" one). After that the card says where
// they go, with Sync now and Change. The work is in bookingCalendarSync.
//
// Owner, 2026-12-02: "sync just means it will add your bookings", so the card
// is a button, not an explanation. The old other way round (busy times in the
// phone calendar blocking clients) was removed the same day.
//
// The link-only version is DiaryCard on their Home: it shows the week and
// sends nothing.
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from '@react-navigation/native';
import {
  getOrCreateCervicedCalendar,
  getWritableCalendars,
  requestCalendarAccess,
  type DeviceCalendar,
} from '../../services/deviceCalendarService';
import { logger } from '../../utils/logger';
import { useAuth } from '../../contexts/AuthContext';
import { CalendarChooserSheet } from './CalendarChooserSheet';
import {
  getBookingsCalendar,
  startAddingBookings,
  stopAddingBookings,
  syncBookingsToCalendar,
} from './bookingCalendarSync';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';

export interface CalendarSyncPalette {
  bg: string;
  card: string;
  surface: string;
  text: string;
  sub: string;
  border: string;
  accent: string;
  onAccent: string;
  danger: string;
}

/** The chooser's first row: a calendar made for the bookings. */
const NEW_CALENDAR = '__new_cerviced_calendar__';

type Phase = 'loading' | 'off' | 'on' | 'denied' | 'gone';

export function CalendarSyncCard({ C }: { C: CalendarSyncPalette }) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { myProviderId } = useAuth();
  const [phase, setPhase] = useState<Phase>('loading');
  const [calendarTitle, setCalendarTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [calendars, setCalendars] = useState<DeviceCalendar[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());

  const refresh = useCallback(async (force: boolean) => {
    if (!myProviderId) return;
    setError(null);
    try {
      const state = await getBookingsCalendar();
      if (!state) { setPhase('off'); return; }
      const result = await syncBookingsToCalendar({ providerId: myProviderId, force });
      if (result.outcome === 'not_connected') { setPhase('off'); return; }
      if (result.outcome === 'no_access') { setPhase('denied'); return; }
      if (result.outcome === 'calendar_gone') { setPhase('gone'); return; }
      const title = (await getWritableCalendars()).find(calendar => calendar.id === state.calendarId)?.title ?? '';
      setCalendarTitle(title);
      setPhase('on');
    } catch (e) {
      logger.error('[CalendarSyncCard] adding bookings failed', e);
      setPhase(prev => (prev === 'loading' ? 'on' : prev));
      setError(tr('discover.page.couldntAddBookings'));
    }
  }, [myProviderId]);

  useFocusEffect(useCallback(() => { void refresh(false); }, [refresh]));

  const openChooser = useCallback(async () => {
    Haptics.selectionAsync().catch(() => {});
    const access = await requestCalendarAccess().catch(() => 'denied' as const);
    if (access !== 'granted') { setPhase('denied'); return; }
    try {
      const [list, state] = await Promise.all([getWritableCalendars(), getBookingsCalendar()]);
      const made: DeviceCalendar = {
        id: NEW_CALENDAR,
        title: tr('discover.page.newCervicedCalendar'),
        color: C.accent,
        sourceName: tr('discover.page.newCervicedCalendarSub'),
      };
      const hasCerviced = list.some(calendar => calendar.title === 'CERVICED');
      setCalendars(hasCerviced ? list : [made, ...list]);
      setChosen(new Set(state && list.some(c => c.id === state.calendarId) ? [state.calendarId] : []));
      setChooserOpen(true);
    } catch (e) {
      logger.error('[CalendarSyncCard] could not list writable calendars', e);
      setError(tr('discover.page.couldnTReadTheCalendarsOn'));
    }
  }, [C.accent]);

  // One calendar at a time: switching one on switches the others off.
  const pick = useCallback((calendarId: string, on: boolean) => {
    setChosen(on ? new Set([calendarId]) : new Set());
  }, []);

  const save = useCallback(async () => {
    const [picked] = [...chosen];
    if (!picked) return;
    setChooserOpen(false);
    setBusy(true);
    try {
      const calendarId = picked === NEW_CALENDAR ? await getOrCreateCervicedCalendar() : picked;
      await startAddingBookings(calendarId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await refresh(true);
    } catch (e) {
      logger.error('[CalendarSyncCard] could not start adding bookings', e);
      setError(tr('discover.page.couldntAddBookings'));
    } finally {
      setBusy(false);
    }
  }, [chosen, refresh]);

  const syncNow = useCallback(async () => {
    Haptics.selectionAsync().catch(() => {});
    setBusy(true);
    try {
      await refresh(true);
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const stop = useCallback(async () => {
    setChooserOpen(false);
    setBusy(true);
    setError(null);
    try {
      await stopAddingBookings();
      setPhase('off');
    } catch (e) {
      logger.error('[CalendarSyncCard] could not stop adding bookings', e);
      setError(tr('discover.page.couldntAddBookings'));
    } finally {
      setBusy(false);
    }
  }, []);

  const subline =
    phase === 'on' && calendarTitle
      ? tr('discover.page.bookingsGoInto', { calendar: calendarTitle })
      : tr('discover.page.bookingsInCalendar');

  return (
    <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border }]}>
      <View style={styles.headerRow}>
        <View style={[styles.icon, { backgroundColor: C.accent + '18' }]}>
          <Ionicons name="sync-outline" size={18} color={C.accent} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: C.text }]}>{tr('discover.page.calendarSync')}</Text>
          <Text style={[styles.sub, { color: C.sub }]}>{subline}</Text>
        </View>
        {phase === 'on' && (
          <TouchableOpacity
            style={[styles.pill, { borderColor: C.accent, backgroundColor: C.surface }]}
            onPress={openChooser}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={tr('discover.page.whichCalendar')}
          >
            <Text style={[styles.pillText, { color: C.accent }]}>{tr('discover.page.changeCalendar')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {phase === 'loading' && <ActivityIndicator color={C.accent} style={styles.spacer} />}

      {phase === 'off' && (
        <TouchableOpacity
          style={[styles.button, { backgroundColor: C.accent }, busy && styles.disabled]}
          onPress={openChooser}
          disabled={busy}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {busy
            ? <ActivityIndicator color={C.onAccent} />
            : <Text style={[styles.buttonText, { color: C.onAccent }]}>{tr('discover.page.syncMyBookings')}</Text>}
        </TouchableOpacity>
      )}

      {phase === 'on' && (
        <TouchableOpacity
          style={[styles.button, styles.outlineButton, { borderColor: C.accent }, busy && styles.disabled]}
          onPress={() => { void syncNow(); }}
          disabled={busy}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {busy
            ? <ActivityIndicator color={C.accent} />
            : <Text style={[styles.buttonText, { color: C.accent }]}>{tr('discover.page.syncNow')}</Text>}
        </TouchableOpacity>
      )}

      {phase === 'denied' && (
        <>
          <Text style={[styles.body, { color: C.sub }]}>{tr('discover.page.cervicedDoesnTHaveAccessTo')}</Text>
          <TouchableOpacity style={[styles.button, { backgroundColor: C.accent }]} onPress={() => { void Linking.openSettings(); }} activeOpacity={0.85}>
            <Text style={[styles.buttonText, { color: C.onAccent }]}>{tr('discover.page.openSettings')}</Text>
          </TouchableOpacity>
        </>
      )}

      {phase === 'gone' && (
        <>
          <Text style={[styles.body, { color: C.sub }]}>{tr('discover.page.bookingsCalendarGone')}</Text>
          <TouchableOpacity style={[styles.button, { backgroundColor: C.accent }]} onPress={openChooser} activeOpacity={0.85}>
            <Text style={[styles.buttonText, { color: C.onAccent }]}>{tr('discover.page.whichCalendar')}</Text>
          </TouchableOpacity>
        </>
      )}

      {error && <Text style={[styles.error, { color: C.danger }]}>{error}</Text>}

      <CalendarChooserSheet
        P={C}
        visible={chooserOpen}
        calendars={calendars}
        chosen={chosen}
        onToggle={pick}
        onSave={save}
        onClose={() => setChooserOpen(false)}
        onDisconnect={phase === 'on' || phase === 'gone' ? stop : undefined}
        title={tr('discover.page.whichCalendar')}
        body={tr('discover.page.bookingsChooserBody')}
        saveLabel={tr('discover.page.addBookingsHere')}
        disconnectLabel={tr('discover.page.stopAddingBookings')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10, marginBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 15, letterSpacing: 0.3 },
  sub: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12, marginTop: 2, lineHeight: 16 },
  pill: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: 'Jura-VariableFont_wght', fontSize: 13, fontWeight: '700' },
  body: { fontFamily: 'Jura-VariableFont_wght', fontSize: 13, lineHeight: 19 },
  spacer: { marginVertical: 8 },
  button: { height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  outlineButton: { backgroundColor: 'transparent', borderWidth: 1.5 },
  buttonText: { fontFamily: 'BakbakOne-Regular', fontSize: 14, letterSpacing: 0.6 },
  disabled: { opacity: 0.5 },
  error: { fontFamily: 'Jura-VariableFont_wght', fontSize: 13, lineHeight: 18 },
});
