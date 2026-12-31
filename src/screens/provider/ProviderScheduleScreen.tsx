import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { useAppDialog } from '../../components/AppDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  getMyProviderProfile,
  getProviderAvailability,
  getProviderAvailabilityWindows,
  saveProviderWeeklySchedule,
  getProviderBlockedDates,
  addProviderBlockedDate,
  removeProviderBlockedDate,
  getProviderBookingsByDate,
  getProviderAvailabilityOverrides,
  addProviderAvailabilityOverride,
  removeProviderAvailabilityOverride,
  getMyProviderServices,
} from '../../services/databaseService';
import type { DbProviderAvailability, DbProviderBlockedDate, DbProviderAvailabilityOverride } from '../../types/database';
import SlidingTabs from '../../components/SlidingTabs';
import { logger } from '../../utils/logger';
import { formatTime12, formatShortDate, dateToYMD as sharedDateToYMD, dayName } from '../../utils/dateUtils';
import { useTranslation } from '../../i18n';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import CloseScheduleSection from '../../features/providers/CloseScheduleSection';
import { navigateAfterDismiss, openProviderBookingOnCalendar } from '../../navigation/rootNavigate';
import { toReleaseDay } from '../../utils/bookingHorizon';
import { readableSheet } from '../../constants/readableWidth';
import { servicesRunningIntoBreak, type MinuteWindow } from '../../utils/workingDayFit';

// ─── Brand palette ────────────────────────────────────────────────────────────
const LIGHT = {
  bg:      '#F5F1EC',
  surface: '#EDE8E2',
  card:    '#FFFFFF',
  accent:  '#5C4033', onAccent: '#FFFFFF',
  ice:     '#FFFFFF',
  text:    '#000000',
  sub:     '#7E6667',
  border:  'rgba(126,102,103,0.14)',
  sep:     'rgba(126,102,103,0.08)',
  iconBg:  'rgba(92,64,51,0.12)',
};
const DARK = {
  bg:      '#1A1815',
  surface: '#201D1A',
  card:    '#252220',
  accent:  '#AF9197', onAccent: '#1A1815',
  ice:     '#FFFFFF',
  text:    '#F0ECE7',
  sub:     '#7E6667',
  border:  'rgba(126,102,103,0.18)',
  sep:     'rgba(126,102,103,0.10)',
  iconBg:  'rgba(175,145,151,0.10)',
};

// ─── Day helpers ──────────────────────────────────────────────────────────────
const SCHEDULE_TABS = [
  { key: 'hours' as const,   labelKey: 'providerBookings.schedule.tab.hours' as const },
  { key: 'blocked' as const, labelKey: 'providerBookings.schedule.tab.blocked' as const },
];
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon → Sun

type DayRow = {
  dow: number;
  isOpen: boolean;
  openTime: string;  // 'HH:MM:SS'
  closeTime: string;
  dirty: boolean;
};
type ExtraPeriod = { openTime: string; closeTime: string };

// 'HH:MM' or 'HH:MM:SS' → minutes from midnight.
const clockMinutes = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

function makeDefault(): DayRow[] {
  return DISPLAY_ORDER.map(dow => ({
    dow,
    isOpen: dow >= 1 && dow <= 5,
    openTime: '09:00:00',
    closeTime: '18:00:00',
    dirty: false,
  }));
}

// ─── Time helpers ─────────────────────────────────────────────────────────────
function hhmmss(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}:00`;
}

function formatTime(t: string): string {
  return formatTime12(t);
}

function timeToDate(t: string): Date {
  const parts = t.split(':').map(Number);
  const h = parts[0] ?? 0;
  const m = parts[1] ?? 0;
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

function dateToYMD(d: Date): string {
  return sharedDateToYMD(d);
}

function formatYMD(ymd: string): string {
  return formatShortDate(ymd);
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function ProviderScheduleScreen() {
  const navigation = useNavigation();
  const { showToast, showConfirm, DialogHost } = useAppDialog();
  const { t, tp } = useTranslation();
  const scheduleTabs = useMemo(
    () => SCHEDULE_TABS.map(tab => ({ key: tab.key, label: t(tab.labelKey) })),
    [t],
  );
  const insets = useSafeAreaInsets();
  const { isDarkMode } = useTheme();
  const P = isDarkMode ? DARK : LIGHT;
  // A link-only provider's hours are their public opening hours (shown on
  // their profile, and one of their go-live steps). Blocked dates only mean
  // something to CERVICED's own booking flow, so that tab isn't offered.
  const { myBookingMode } = useAuth();
  const hoursOnly = myBookingMode === 'external';

  const [tab, setTab] = useState<'hours' | 'blocked'>('hours');
  const [providerId, setProviderId] = useState<string | null>(null);
  const [releaseDay, setReleaseDay] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  // Hours tab opens as a read-only summary; the header Edit button flips it
  // into the editable state (tappable chips, day toggles, Add break, Save).
  const [editing, setEditing] = useState(false);

  // Hours tab state
  const [days, setDays] = useState<DayRow[]>(makeDefault());
  const [extraPeriods, setExtraPeriods] = useState<Record<number, ExtraPeriod[]>>({});
  // Their services' names and lengths, for the note naming any that only fit
  // a day by running into a break (the booking rule in utils/workingDayFit).
  const [serviceLengths, setServiceLengths] = useState<{ id: string; name: string; durationMinutes: number }[]>([]);

  // Time picker state
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{ dow: number; field: 'open' | 'close'; periodIndex?: number | undefined } | null>(null);
  const [pickerDate, setPickerDate] = useState<Date>(new Date());

  // Blocked dates tab state
  const [blockedDates, setBlockedDates] = useState<DbProviderBlockedDate[]>([]);
  const [blockPickerVisible, setBlockPickerVisible] = useState(false);
  const [blockPickerDate, setBlockPickerDate] = useState<Date>(new Date());
  const [blockReason, setBlockReason] = useState('');
  const [addingBlock, setAddingBlock] = useState(false);

  // Custom hours (overrides) state
  const [overrides, setOverrides] = useState<DbProviderAvailabilityOverride[]>([]);
  const [overrideDate, setOverrideDate] = useState<Date>(new Date());
  const [overrideDatePickerVisible, setOverrideDatePickerVisible] = useState(false);
  const [overrideOpenTime, setOverrideOpenTime] = useState('09:00:00');
  const [overrideCloseTime, setOverrideCloseTime] = useState('18:00:00');
  const [overrideTimePickerVisible, setOverrideTimePickerVisible] = useState(false);
  const [overrideTimeField, setOverrideTimeField] = useState<'open' | 'close'>('open');
  const [overridePickerDate, setOverridePickerDate] = useState<Date>(new Date());
  const [addingOverride, setAddingOverride] = useState(false);

  // ── Load data ──────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      const profile = await getMyProviderProfile();
      if (!profile) return;
      setProviderId(profile.id);
      setReleaseDay(toReleaseDay(profile.automation_settings?.scheduleReleaseDay));

      const [avail, windows, blocked, ovr, services] = await Promise.all([
        getProviderAvailability(profile.id),
        getProviderAvailabilityWindows(profile.id).catch(() => []),
        getProviderBlockedDates(profile.id),
        getProviderAvailabilityOverrides(profile.id, dateToYMD(new Date())).catch(() => []),
        // Only feeds the note, so a failure leaves it out rather than the hours.
        getMyProviderServices().catch((e: unknown) => {
          logger.warn('ProviderScheduleScreen services for the break note:', e);
          return [];
        }),
      ]);
      setServiceLengths(services.map(sv => ({ id: sv.id, name: sv.name, durationMinutes: sv.duration_minutes ?? 0 })));

      if (windows.length > 0 || avail.length > 0) {
        const extras: Record<number, ExtraPeriod[]> = {};
        for (const day of DISPLAY_ORDER) {
          extras[day] = windows
            .filter(w => w.day_of_week === day)
            .slice(1)
            .map(w => ({ openTime: w.start_time, closeTime: w.end_time }));
        }
        setExtraPeriods(extras);
        setDays(makeDefault().map(row => {
          // Existing schedules created by older versions have one period per
          // day; display that period in this concise weekly editor.
          const window = windows.find(w => w.day_of_week === row.dow);
          const dbRow = avail.find((a: DbProviderAvailability) => a.day_of_week === row.dow);
          if (window) return {
            ...row,
            isOpen: true,
            openTime: window.start_time,
            closeTime: window.end_time,
            dirty: false,
          };
          if (!dbRow) return row;
          return {
            ...row,
            isOpen: !dbRow.is_closed,
            openTime: dbRow.open_time,
            closeTime: dbRow.close_time,
            dirty: false,
          };
        }));
      }
      setBlockedDates(blocked);
      setOverrides(ovr);
    } catch (e) {
      logger.error('ProviderScheduleScreen loadData:', e);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Follows the hours as they're edited, so the note appears the moment a
  // break makes a service longer than every stretch of a day.
  const runIntoBreak = useMemo(() => {
    const week: MinuteWindow[][] = days
      .filter(day => day.isOpen)
      .map(day => [
        { start: clockMinutes(day.openTime), end: clockMinutes(day.closeTime) },
        ...(extraPeriods[day.dow] ?? []).map(p => ({ start: clockMinutes(p.openTime), end: clockMinutes(p.closeTime) })),
      ]);
    return servicesRunningIntoBreak(serviceLengths, week);
  }, [days, extraPeriods, serviceLengths]);

  // ── Hours tab handlers ─────────────────────────────────────────────────────
  function toggleDay(dow: number) {
    setDays(prev => prev.map(d => d.dow === dow ? { ...d, isOpen: !d.isOpen, dirty: true } : d));
  }

  function openTimePicker(dow: number, field: 'open' | 'close', periodIndex?: number) {
    const row = days.find(d => d.dow === dow)!;
    const extra = periodIndex === undefined ? null : extraPeriods[dow]?.[periodIndex];
    setPickerTarget({ dow, field, periodIndex });
    setPickerDate(timeToDate(field === 'open' ? (extra?.openTime ?? row.openTime) : (extra?.closeTime ?? row.closeTime)));
    setPickerVisible(true);
  }

  function handleTimeChange(_: DateTimePickerEvent, date?: Date) {
    if (!date || !pickerTarget) return;
    if (Platform.OS === 'android') setPickerVisible(false);
    const timeStr = hhmmss(date);
    if (pickerTarget.periodIndex !== undefined) {
      setExtraPeriods(prev => ({
        ...prev,
        [pickerTarget.dow]: (prev[pickerTarget.dow] ?? []).map((period, index) =>
          index === pickerTarget.periodIndex
            ? (pickerTarget.field === 'open' ? { ...period, openTime: timeStr } : { ...period, closeTime: timeStr })
            : period,
        ),
      }));
      return;
    }
    setDays(prev => prev.map(d => {
      if (d.dow !== pickerTarget.dow) return d;
      return pickerTarget.field === 'open'
        ? { ...d, openTime: timeStr, dirty: true }
        : { ...d, closeTime: timeStr, dirty: true };
    }));
  }

  function addSplitPeriod(dow: number) {
    const row = days.find(d => d.dow === dow);
    if (!row) return;
    const [oh, om] = row.openTime.split(':').map(Number);
    const [ch, cm] = row.closeTime.split(':').map(Number);
    const open = (oh ?? 0) * 60 + (om ?? 0);
    const close = (ch ?? 0) * 60 + (cm ?? 0);
    if (close - open < 180) { showToast(t('providerBookings.schedule.toast.breakNeedsHours'), 'info'); return; }
    const breakStart = Math.floor((open + close - 60) / 2 / 15) * 15;
    const toTime = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}:00`;
    setDays(prev => prev.map(d => d.dow === dow ? { ...d, closeTime: toTime(breakStart), dirty: true } : d));
    setExtraPeriods(prev => ({ ...prev, [dow]: [...(prev[dow] ?? []), { openTime: toTime(breakStart + 60), closeTime: row.closeTime }] }));
  }

  function removeExtraPeriod(dow: number, index: number) {
    setExtraPeriods(prev => ({ ...prev, [dow]: (prev[dow] ?? []).filter((_, i) => i !== index) }));
  }

  async function handleSaveHours() {
    if (!providerId) return;
    // Write EVERY day, not just the ones the provider touched. The rows the
    // provider never toggled still render as open Mon-Fri 9-6 (makeDefault())
    // — that's what they see and believe they're saving — but a day with no
    // row in provider_availability is treated as closed everywhere a client
    // checks availability (AvailabilityService, enforce_booking_bookability). Saving only
    // "dirty" days meant a provider who accepted the shown defaults, or only
    // edited one day, ended up with some or all days silently un-persisted:
    // the screen looked fully configured but clients could never book those
    // days at all.
    setSaving(true);
    try {
      const allWindows = days.flatMap(d => d.isOpen ? [
        { day_of_week: d.dow, start_time: d.openTime, end_time: d.closeTime },
        ...(extraPeriods[d.dow] ?? []).map(period => ({ day_of_week: d.dow, start_time: period.openTime, end_time: period.closeTime })),
      ] : []);
      const invalid = allWindows.some(w => w.start_time >= w.end_time)
        || allWindows.some((w, index) => allWindows.some((other, otherIndex) =>
          index !== otherIndex && w.day_of_week === other.day_of_week && w.start_time < other.end_time && w.end_time > other.start_time,
        ));
      if (invalid) { showToast(t('providerBookings.schedule.toast.invalidPeriods'), 'error'); return; }
      await saveProviderWeeklySchedule(
        providerId,
        days.map(d => ({
          day_of_week: d.dow,
          open_time: d.openTime,
          close_time: d.closeTime,
          is_closed: !d.isOpen,
        })),
        allWindows,
      );
      setDays(prev => prev.map(d => ({ ...d, dirty: false })));
      setEditing(false);
      navigation.goBack();
    } catch {
      showToast(t('providerBookings.schedule.toast.saveHoursFailed'), 'error');
    } finally {
      setSaving(false);
    }
  }

  // ── Blocked dates handlers ─────────────────────────────────────────────────
  async function handleAddBlock() {
    if (!providerId) return;
    setAddingBlock(true);
    try {
      const ymd = dateToYMD(blockPickerDate);
      if (blockedDates.some(b => b.blocked_date === ymd)) {
        showToast(t('providerBookings.schedule.toast.alreadyBlocked'), 'info');
        return;
      }
      const existingBookings = await getProviderBookingsByDate(providerId, ymd);
      if (existingBookings.length > 0) {
        setAddingBlock(false);
        showConfirm(
          tp('providerBookings.schedule.confirm.bookingsOnDate', existingBookings.length),
          t('providerBookings.schedule.confirm.bookingsOnDateBody'),
          [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('providerBookings.schedule.confirm.blockAnyway'),
              style: 'destructive',
              onPress: () => { void commitBlockDate(providerId, ymd); },
            },
          ],
        );
        return;
      }
      await commitBlockDate(providerId, ymd);
    } catch {
      showToast(t('providerBookings.schedule.toast.blockFailed'), 'error');
      setAddingBlock(false);
    }
  }

  async function commitBlockDate(providerId: string, ymd: string) {
    setAddingBlock(true);
    try {
      await addProviderBlockedDate(providerId, ymd, blockReason.trim() || null);
      setBlockReason('');
      const updated = await getProviderBlockedDates(providerId);
      setBlockedDates(updated);
    } catch {
      showToast(t('providerBookings.schedule.toast.blockFailed'), 'error');
    } finally {
      setAddingBlock(false);
    }
  }

  async function handleRemoveBlock(id: string) {
    try {
      await removeProviderBlockedDate(id, providerId ?? undefined);
      setBlockedDates(prev => prev.filter(b => b.id !== id));
    } catch {
      showToast(t('providerBookings.schedule.toast.removeBlockFailed'), 'error');
    }
  }

  function openOverrideTimePicker(field: 'open' | 'close') {
    setOverrideTimeField(field);
    const t = field === 'open' ? overrideOpenTime : overrideCloseTime;
    setOverridePickerDate(timeToDate(t));
    setOverrideTimePickerVisible(true);
  }

  function handleOverrideTimeChange(_: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === 'android') setOverrideTimePickerVisible(false);
    if (!date) return;
    const t = hhmmss(date);
    if (overrideTimeField === 'open') setOverrideOpenTime(t);
    else setOverrideCloseTime(t);
    setOverridePickerDate(date);
  }

  async function handleAddOverride() {
    if (!providerId) return;
    setAddingOverride(true);
    try {
      await addProviderAvailabilityOverride(providerId, {
        availability_date: dateToYMD(overrideDate),
        is_closed: false,
        start_time: overrideOpenTime,
        end_time: overrideCloseTime,
      });
      const updated = await getProviderAvailabilityOverrides(providerId, dateToYMD(new Date()));
      setOverrides(updated);
      showToast(t('providerBookings.schedule.toast.customSaved'), 'success');
    } catch {
      showToast(t('providerBookings.schedule.toast.customSaveFailed'), 'error');
    } finally {
      setAddingOverride(false);
    }
  }

  async function handleRemoveOverride(id: string) {
    try {
      await removeProviderAvailabilityOverride(id, providerId ?? undefined);
      setOverrides(prev => prev.filter(o => o.id !== id));
    } catch {
      showToast(t('providerBookings.schedule.toast.customRemoveFailed'), 'error');
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={[s.root, { backgroundColor: P.bg }]}>
      <SafeAreaView style={[s.safe, { backgroundColor: P.bg }]} edges={['top']}>
        <KeyboardDismissView style={s.keyboardView}>
        {/* Header */}
        <View style={s.header}>
          <Text style={[s.headerTitle, { color: P.text }]}>{hoursOnly ? t('providerBookings.schedule.title.openingHours') : t('providerBookings.schedule.title.mySchedule')}</Text>
          <View style={s.headerActions}>
            <TouchableOpacity style={[s.closeBtn, { backgroundColor: P.surface }]} onPress={() => navigation.goBack()} accessibilityLabel={t('providerBookings.schedule.closeA11y')}>
              <Ionicons name="close" size={22} color={P.sub} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Segmented control */}
        {!hoursOnly && (
        <View style={[s.segWrap, { backgroundColor: P.surface }]}>
          <SlidingTabs
            tabs={scheduleTabs}
            activeKey={tab}
            onPress={setTab}
            accentColor={P.accent}
            inactiveTextColor={P.sub}
            activeTextColor={P.onAccent}
            scrollable={false}
          />
        </View>
        )}

        {!hoursOnly && providerId && (
          <CloseScheduleSection
            providerId={providerId}
            releaseDay={releaseDay}
            palette={P}
            isDarkMode={isDarkMode}
            showToast={showToast}
            onOpenBooking={(bookingId, date, openReschedule) => {
              // After the sheet has slid away: iOS won't present the booking's
              // reschedule sheet while this one is still dismissing.
              navigateAfterDismiss(() => openProviderBookingOnCalendar(bookingId, date, openReschedule));
            }}
          />
        )}

        {/* ── Hours tab ───────────────────────────────────────────────────── */}
        {tab === 'hours' && (
          <>
            <ScrollView
              style={s.list}
              contentContainerStyle={s.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
            >
              {days.map((day, idx) => (
                <View key={day.dow} style={[s.dayRow, idx < days.length - 1 && [s.dayRowBorder, { borderBottomColor: P.border }]]}>
                  <View style={s.dayLeft}>
                    <Text style={[s.dayLabel, { color: P.text }]}>{dayName(day.dow)}</Text>
                    {!day.isOpen && <Text style={[s.closedTag, { color: P.sub }]}>{t('providerBookings.schedule.closed')}</Text>}
                  </View>
                  <View style={s.dayRight}>
                    {editing ? (
                      <>
                        {day.isOpen && (
                          <View style={s.periodStack}>
                            <View style={s.timeRow}>
                              <TouchableOpacity style={[s.timeBtn, { backgroundColor: P.card }]} onPress={() => openTimePicker(day.dow, 'open')}>
                                <Text style={[s.timeTxt, { color: P.text }]}>{formatTime(day.openTime)}</Text>
                              </TouchableOpacity>
                              <Text style={[s.timeSep, { color: P.sub }]}>→</Text>
                              <TouchableOpacity style={[s.timeBtn, { backgroundColor: P.card }]} onPress={() => openTimePicker(day.dow, 'close')}>
                                <Text style={[s.timeTxt, { color: P.text }]}>{formatTime(day.closeTime)}</Text>
                              </TouchableOpacity>
                            </View>
                            {(extraPeriods[day.dow] ?? []).map((period, periodIndex) => (
                              <View key={`${day.dow}-${periodIndex}`} style={s.timeRow}>
                                <TouchableOpacity style={[s.timeBtn, { backgroundColor: P.card }]} onPress={() => openTimePicker(day.dow, 'open', periodIndex)}>
                                  <Text style={[s.timeTxt, { color: P.text }]}>{formatTime(period.openTime)}</Text>
                                </TouchableOpacity>
                                <Text style={[s.timeSep, { color: P.sub }]}>→</Text>
                                <TouchableOpacity style={[s.timeBtn, { backgroundColor: P.card }]} onPress={() => openTimePicker(day.dow, 'close', periodIndex)}>
                                  <Text style={[s.timeTxt, { color: P.text }]}>{formatTime(period.closeTime)}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => removeExtraPeriod(day.dow, periodIndex)} hitSlop={8}>
                                  <Ionicons name="close-circle-outline" size={17} color={P.sub} />
                                </TouchableOpacity>
                              </View>
                            ))}
                            <TouchableOpacity style={s.breakBtn} onPress={() => addSplitPeriod(day.dow)}>
                              <Ionicons name="add" size={14} color={P.accent} />
                              <Text style={[s.breakTxt, { color: P.accent }]}>{t('providerBookings.schedule.addBreak')}</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                        <Switch
                          value={day.isOpen}
                          onValueChange={() => toggleDay(day.dow)}
                          trackColor={{ false: P.surface, true: P.accent }}
                          thumbColor={day.isOpen ? P.ice : P.sub}
                        />
                      </>
                    ) : (
                      day.isOpen && (
                        <View style={s.periodStack}>
                          <Text style={[s.roTime, { color: P.text }]}>{formatTime(day.openTime)} → {formatTime(day.closeTime)}</Text>
                          {(extraPeriods[day.dow] ?? []).map((period, periodIndex) => (
                            <Text key={`${day.dow}-ro-${periodIndex}`} style={[s.roTime, { color: P.sub }]}>
                              {formatTime(period.openTime)} → {formatTime(period.closeTime)}
                            </Text>
                          ))}
                        </View>
                      )
                    )}
                  </View>
                </View>
              ))}

              {runIntoBreak.length > 0 && (
                <View style={[s.breakNote, { backgroundColor: P.surface }]}>
                  <Ionicons name="time-outline" size={18} color={P.accent} style={s.breakNoteIcon} />
                  <View style={s.breakNoteText}>
                    <Text style={[s.breakNoteTitle, { color: P.text }]}>
                      {runIntoBreak.length === 1
                        ? t('providerBookings.schedule.runsIntoBreak.single', { service: runIntoBreak[0]!.name })
                        : t('providerBookings.schedule.runsIntoBreak.several', {
                            first: runIntoBreak.slice(0, -1).map(sv => sv.name).join(', '),
                            last: runIntoBreak[runIntoBreak.length - 1]!.name,
                          })}
                    </Text>
                    <Text style={[s.breakNoteBody, { color: P.sub }]}>
                      {t(runIntoBreak.length === 1 ? 'providerBookings.schedule.runsIntoBreak.whySingle' : 'providerBookings.schedule.runsIntoBreak.whySeveral')}
                    </Text>
                  </View>
                </View>
              )}

              {/* One interchangeable button, inside the scroll so it's always
                  reachable: "Edit Hours" while read-only, "Save Hours" once
                  editing — same button, same spot. */}
              <TouchableOpacity
                style={[s.saveBtn, { backgroundColor: P.accent, borderColor: P.ice + '30', marginTop: 16, marginBottom: Math.max(16, insets.bottom) }, saving && s.saveBtnDim]}
                onPress={editing ? handleSaveHours : () => setEditing(true)}
                disabled={saving}
              >
                {saving
                  ? <ActivityIndicator color={P.onAccent} size="small" />
                  : <Text style={[s.saveTxt, { color: P.onAccent }]}>{editing ? t('providerBookings.schedule.saveHours') : t('providerBookings.schedule.editHours')}</Text>
                }
              </TouchableOpacity>
            </ScrollView>

            {/* Native time picker (iOS inline / Android modal) */}
            {pickerVisible && (
              Platform.OS === 'ios' ? (
                <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" visible={pickerVisible}>
                  <View style={s.pickerModalWrap}>
                    {/* Tap-to-dismiss overlay — sibling of sheet, never its parent */}
                    <TouchableOpacity
                      style={s.pickerDismiss}
                      activeOpacity={1}
                      onPress={() => setPickerVisible(false)}
                    />
                    <View style={[s.pickerSheet, { backgroundColor: P.surface }]}>
                      <View style={[s.pickerHeader, { borderBottomColor: P.border }]}>
                        <Text style={[s.pickerLabel, { color: P.text }]}>
                          {pickerTarget
                            ? t(pickerTarget.field === 'open' ? 'providerBookings.schedule.picker.dayOpen' : 'providerBookings.schedule.picker.dayClose', { day: dayName(pickerTarget.dow, 'short') })
                            : ''}
                        </Text>
                        <TouchableOpacity onPress={() => setPickerVisible(false)}>
                          <Text style={[s.pickerDone, { color: P.accent }]}>{t('common.done')}</Text>
                        </TouchableOpacity>
                      </View>
                      <DateTimePicker
                        mode="time"
                        value={pickerDate}
                        onChange={handleTimeChange}
                        display="spinner"
                        themeVariant={isDarkMode ? 'dark' : 'light'}
                        textColor={P.text}
                        style={{ width: '100%' }}
                      />
                      <View style={{ height: Math.max(24, insets.bottom), backgroundColor: P.surface }} />
                    </View>
                  </View>
                </Modal>
              ) : (
                <DateTimePicker
                  mode="time"
                  value={pickerDate}
                  onChange={handleTimeChange}
                  display="default"
                />
              )
            )}
          </>
        )}

        {/* ── Blocked Dates tab ────────────────────────────────────────────── */}
        {tab === 'blocked' && (
          <ScrollView
            style={s.list}
            contentContainerStyle={s.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            {/* Add new blocked date */}
            <View style={[s.blockAddCard, { backgroundColor: P.surface }]}>
              <Text style={[s.blockAddTitle, { color: P.text }]}>{t('providerBookings.schedule.blockTitle')}</Text>
              <TouchableOpacity style={[s.datePickBtn, { backgroundColor: P.card }]} onPress={() => setBlockPickerVisible(true)}>
                <Ionicons name="calendar-outline" size={16} color={P.accent} />
                <Text style={[s.datePickTxt, { color: P.text }]}>{formatYMD(dateToYMD(blockPickerDate))}</Text>
              </TouchableOpacity>
              <TextInput
                style={[s.reasonInput, { backgroundColor: P.card, color: P.text }]}
                placeholder={t('providerBookings.schedule.reasonPlaceholder')}
                placeholderTextColor={P.sub}
                value={blockReason}
                onChangeText={setBlockReason}
                returnKeyType="done"
                onSubmitEditing={Keyboard.dismiss}
              />
              <TouchableOpacity
                style={[s.addBlockBtn, { backgroundColor: P.accent, borderColor: P.ice + '30' }, addingBlock && s.saveBtnDim]}
                onPress={handleAddBlock}
                disabled={addingBlock}
              >
                {addingBlock
                  ? <ActivityIndicator color={P.onAccent} size="small" />
                  : <Text style={[s.saveTxt, { color: P.onAccent }]}>{t('providerBookings.schedule.blockThisDate')}</Text>
                }
              </TouchableOpacity>
            </View>

            {/* Date picker for block */}
            {blockPickerVisible && (
              Platform.OS === 'ios' ? (
                <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" visible={blockPickerVisible}>
                  <View style={s.pickerModalWrap}>
                    <TouchableOpacity
                      style={s.pickerDismiss}
                      activeOpacity={1}
                      onPress={() => setBlockPickerVisible(false)}
                    />
                    <View style={[s.pickerSheet, { backgroundColor: P.surface }]}>
                      <View style={[s.pickerHeader, { borderBottomColor: P.border }]}>
                        <Text style={[s.pickerLabel, { color: P.text }]}>{t('providerBookings.schedule.picker.selectDate')}</Text>
                        <TouchableOpacity onPress={() => setBlockPickerVisible(false)}>
                          <Text style={[s.pickerDone, { color: P.accent }]}>{t('common.done')}</Text>
                        </TouchableOpacity>
                      </View>
                      <DateTimePicker
                        mode="date"
                        value={blockPickerDate}
                        onChange={(_, d) => { if (d) setBlockPickerDate(d); }}
                        display="spinner"
                        themeVariant={isDarkMode ? 'dark' : 'light'}
                        textColor={P.text}
                        minimumDate={new Date()}
                        style={{ width: '100%' }}
                      />
                      <View style={{ height: Math.max(24, insets.bottom), backgroundColor: P.surface }} />
                    </View>
                  </View>
                </Modal>
              ) : (
                <DateTimePicker
                  mode="date"
                  value={blockPickerDate}
                  onChange={(_, d) => { if (d) { setBlockPickerDate(d); setBlockPickerVisible(false); } }}
                  display="default"
                  minimumDate={new Date()}
                />
              )
            )}

            {/* Existing blocked dates list */}
            {blockedDates.length === 0 ? (
              <View style={s.emptyBlock}>
                <Ionicons name="calendar-clear-outline" size={32} color={P.sub} />
                <Text style={[s.emptyBlockTxt, { color: P.sub }]}>{t('providerBookings.schedule.noBlocked')}</Text>
              </View>
            ) : (
              <>
                <Text style={[s.sectionLabel, { color: P.sub }]}>{t('providerBookings.schedule.blockedDays')}</Text>
                {blockedDates.map(b => (
                  <View key={b.id} style={[s.blockedRow, { backgroundColor: P.surface }]}>
                    <View style={s.blockedInfo}>
                      <Text style={[s.blockedDate, { color: P.text }]}>{formatYMD(b.blocked_date)}</Text>
                      {b.reason ? <Text style={[s.blockedReason, { color: P.sub }]}>{b.reason}</Text> : null}
                    </View>
                    <TouchableOpacity style={s.trashBtn} onPress={() => handleRemoveBlock(b.id)}>
                      <Ionicons name="trash-outline" size={18} color="#FF6868" />
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}

            {/* ── Custom hours for a specific date ───────────────────────── */}
            <View style={[s.blockAddCard, { backgroundColor: P.surface, marginTop: 24 }]}>
              <Text style={[s.blockAddTitle, { color: P.text }]}>{t('providerBookings.schedule.customTitle')}</Text>
              <Text style={[s.blockedReason, { color: P.sub, marginBottom: 4 }]}>
                {t('providerBookings.schedule.customBody')}
              </Text>

              {/* Date picker */}
              <TouchableOpacity style={[s.datePickBtn, { backgroundColor: P.card }]} onPress={() => setOverrideDatePickerVisible(true)}>
                <Ionicons name="calendar-outline" size={16} color={P.accent} />
                <Text style={[s.datePickTxt, { color: P.text }]}>{formatYMD(dateToYMD(overrideDate))}</Text>
              </TouchableOpacity>

              {/* Time pickers row */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
                <TouchableOpacity style={[s.timeBtn, { backgroundColor: P.card, flex: 1, alignItems: 'center' }]} onPress={() => openOverrideTimePicker('open')}>
                  <Text style={[s.timeTxt, { color: P.text }]}>{formatTime(overrideOpenTime)}</Text>
                </TouchableOpacity>
                <Text style={[s.timeSep, { color: P.sub }]}>→</Text>
                <TouchableOpacity style={[s.timeBtn, { backgroundColor: P.card, flex: 1, alignItems: 'center' }]} onPress={() => openOverrideTimePicker('close')}>
                  <Text style={[s.timeTxt, { color: P.text }]}>{formatTime(overrideCloseTime)}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[s.addBlockBtn, { backgroundColor: P.accent, borderColor: P.ice + '30', marginTop: 4 }, addingOverride && s.saveBtnDim]}
                onPress={handleAddOverride}
                disabled={addingOverride}
              >
                {addingOverride
                  ? <ActivityIndicator color={P.onAccent} size="small" />
                  : <Text style={[s.saveTxt, { color: P.onAccent }]}>{t('providerBookings.schedule.saveCustom')}</Text>
                }
              </TouchableOpacity>
            </View>

            {/* Date picker for override date */}
            {overrideDatePickerVisible && (
              Platform.OS === 'ios' ? (
                <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" visible={overrideDatePickerVisible}>
                  <View style={s.pickerModalWrap}>
                    <TouchableOpacity style={s.pickerDismiss} activeOpacity={1} onPress={() => setOverrideDatePickerVisible(false)} />
                    <View style={[s.pickerSheet, { backgroundColor: P.surface }]}>
                      <View style={[s.pickerHeader, { borderBottomColor: P.border }]}>
                        <Text style={[s.pickerLabel, { color: P.text }]}>{t('providerBookings.schedule.picker.selectDate')}</Text>
                        <TouchableOpacity onPress={() => setOverrideDatePickerVisible(false)}>
                          <Text style={[s.pickerDone, { color: P.accent }]}>{t('common.done')}</Text>
                        </TouchableOpacity>
                      </View>
                      <DateTimePicker mode="date" value={overrideDate} onChange={(_, d) => { if (d) setOverrideDate(d); }} display="spinner" themeVariant={isDarkMode ? 'dark' : 'light'} textColor={P.text} minimumDate={new Date()} style={{ width: '100%' }} />
                      <View style={{ height: Math.max(24, insets.bottom), backgroundColor: P.surface }} />
                    </View>
                  </View>
                </Modal>
              ) : (
                <DateTimePicker mode="date" value={overrideDate} onChange={(_, d) => { if (d) { setOverrideDate(d); setOverrideDatePickerVisible(false); } }} display="default" minimumDate={new Date()} />
              )
            )}

            {/* Time picker for override open/close */}
            {overrideTimePickerVisible && (
              Platform.OS === 'ios' ? (
                <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" visible={overrideTimePickerVisible}>
                  <View style={s.pickerModalWrap}>
                    <TouchableOpacity style={s.pickerDismiss} activeOpacity={1} onPress={() => setOverrideTimePickerVisible(false)} />
                    <View style={[s.pickerSheet, { backgroundColor: P.surface }]}>
                      <View style={[s.pickerHeader, { borderBottomColor: P.border }]}>
                        <Text style={[s.pickerLabel, { color: P.text }]}>{overrideTimeField === 'open' ? t('providerBookings.schedule.picker.openTime') : t('providerBookings.schedule.picker.closeTime')}</Text>
                        <TouchableOpacity onPress={() => setOverrideTimePickerVisible(false)}>
                          <Text style={[s.pickerDone, { color: P.accent }]}>{t('common.done')}</Text>
                        </TouchableOpacity>
                      </View>
                      <DateTimePicker mode="time" value={overridePickerDate} onChange={handleOverrideTimeChange} display="spinner" themeVariant={isDarkMode ? 'dark' : 'light'} textColor={P.text} style={{ width: '100%' }} />
                      <View style={{ height: Math.max(24, insets.bottom), backgroundColor: P.surface }} />
                    </View>
                  </View>
                </Modal>
              ) : (
                <DateTimePicker mode="time" value={overridePickerDate} onChange={handleOverrideTimeChange} display="default" />
              )
            )}

            {/* Existing overrides list */}
            {overrides.length > 0 && (
              <>
                <Text style={[s.sectionLabel, { color: P.sub, marginTop: 24 }]}>{t('providerBookings.schedule.customList')}</Text>
                {overrides.map(o => (
                  <View key={o.id} style={[s.blockedRow, { backgroundColor: P.surface }]}>
                    <View style={s.blockedInfo}>
                      <Text style={[s.blockedDate, { color: P.text }]}>{formatYMD(o.availability_date)}</Text>
                      <Text style={[s.blockedReason, { color: P.sub }]}>
                        {o.start_time && o.end_time ? `${formatTime(o.start_time)} → ${formatTime(o.end_time)}` : t('providerBookings.schedule.closed')}
                      </Text>
                    </View>
                    <TouchableOpacity style={s.trashBtn} onPress={() => handleRemoveOverride(o.id)}>
                      <Ionicons name="trash-outline" size={18} color="#FF6868" />
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        )}

        </KeyboardDismissView>
      </SafeAreaView>
      <DialogHost />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:    { flex: 1 },
  center:  { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  headerActions: { flexDirection: 'row', gap: 8 },
  closeBtn:    { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },

  segWrap:      { flexDirection: 'row', marginHorizontal: 16, marginBottom: 16, borderRadius: 12, padding: 4 },

  safe:        { flex: 1 },
  keyboardView:{ flex: 1 },
  list:        { flex: 1 },
  // No bottom nav on this screen (ROUTES_WITHOUT_TAB_BAR), so the lists only
  // clear the home indicator: the Save button adds insets.bottom itself.
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },

  // Day rows
  dayRow:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  dayRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth },
  dayLeft:      { flex: 1 },
  dayLabel:     { fontSize: 16, fontWeight: '500' },
  closedTag:    { fontSize: 12, marginTop: 2 },
  dayRight:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  timeRow:      { flexDirection: 'row', alignItems: 'center', gap: 6 },
  periodStack:  { gap: 5, alignItems: 'flex-end' },
  timeBtn:      { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  timeTxt:      { fontSize: 13, fontWeight: '600' },
  roTime:       { fontSize: 14, fontWeight: '600' },
  breakNote:      { flexDirection: 'row', borderRadius: 14, padding: 14, marginTop: 16 },
  breakNoteIcon:  { marginTop: 1, marginRight: 10 },
  breakNoteText:  { flex: 1 },
  breakNoteTitle: { fontSize: 14, fontWeight: '700', lineHeight: 19 },
  breakNoteBody:  { fontSize: 13, lineHeight: 18, marginTop: 4 },
  timeSep:      { fontSize: 12 },
  breakBtn:     { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-end', paddingVertical: 2 },
  breakTxt:     { fontSize: 11, fontWeight: '700' },

  // Footer save button
  saveBtn:     { borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1 },
  saveBtnDim:  { opacity: 0.6 },
  saveTxt:     { fontSize: 15, fontWeight: '700' },

  // Native time/date picker bottom sheet (iOS)
  // Overlay and sheet are SIBLINGS inside pickerModalWrap so the overlay colour
  // never leaks through the sheet — the sheet's own background covers everything below it.
  pickerModalWrap: { flex: 1, flexDirection: 'column' },
  pickerDismiss:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  pickerSheet: { ...readableSheet, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
  pickerHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerLabel:   { fontSize: 15, fontWeight: '600' },
  pickerDone:    { fontSize: 15, fontWeight: '700' },

  // Blocked dates tab
  blockAddCard:  { borderRadius: 16, padding: 16, marginBottom: 20, gap: 12 },
  blockAddTitle: { fontSize: 16, fontWeight: '600' },
  datePickBtn:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  datePickTxt:   { fontSize: 15, fontWeight: '500' },
  reasonInput:   { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  addBlockBtn:   { borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1 },

  sectionLabel:  { fontSize: 13, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 10 },

  blockedRow:    { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8 },
  blockedInfo:   { flex: 1 },
  blockedDate:   { fontSize: 15, fontWeight: '600' },
  blockedReason: { fontSize: 13, marginTop: 2 },
  trashBtn:      { padding: 6 },

  emptyBlock:    { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyBlockTxt: { fontSize: 15 },
});
