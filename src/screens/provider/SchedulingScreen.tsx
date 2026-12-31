/**
 * Scheduling & Availability — every "when can clients book me" setting in one
 * place. This screen is the SOURCE OF TRUTH for each field it renders: no
 * other screen may edit them (see the ownership note on each save below).
 *
 * Availability used to be spread across three screens with no single place a
 * provider could reason about it:
 *
 *   • ServicesPricingScreen  — typical windows, new clients, walk-ins, groups
 *   • ProviderAutomationsScreen — buffer, booking horizon, min notice, slot
 *     intervals, daily cap
 *   • ProviderScheduleScreen — the actual working-hours calendar
 *
 * The first two moved here. The calendar did NOT: it's a 839-line screen with
 * its own blocked-date/override editors, so this screen links out to it rather
 * than absorbing or duplicating it.
 *
 * PERSISTENCE — this screen deliberately mirrors ProviderAutomationsScreen's
 * dual-write rather than inventing its own:
 *   1. `user_metadata` (pa_* keys) — legacy, still read as a fallback.
 *   2. the `providers` row — what the booking flow and pg_cron jobs actually
 *      read. A setting written only to user_metadata is invisible to them and
 *      silently does nothing.
 * Both must be written. See the load path below for the same precedence order.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { logger } from '../../utils/logger';
import { useTheme } from '../../contexts/ThemeContext';
import { useTranslation, tr } from '../../i18n';
import { toUserMessage } from '../../utils/userFacingError';
import {
  getMyProviderProfileContext,
  updateCurrentUserMetadata,
  updateProviderContactDetails,
  updateProviderScheduleSettings,
  updateProviderMaxBookingsPerDay,
  updateProviderRequestSettings,
  mergeProviderAutomationSettings,
} from '../../services/databaseService';
import {
  DEFAULT_RELEASE_TIME,
  lastBookableDate,
  nextReleaseMoment,
  parseBookingWindowDays,
  releaseSettingsPatch,
  releaseTimeLabel,
  rollingWindowExplainer,
  toReleaseDay,
  toReleaseTime,
} from '../../utils/bookingHorizon';
import { formatShortDayDate, formatTime12, ordinalSuffix } from '../../utils/dateUtils';
import {
  Card, ChipGroup, Field, RadioGroup, ToggleRow, SectionLabel, Toast, SaveButton,
  useBusinessPalette, s,
} from '../../features/business-details/BusinessDetailsKit';
import { useAppDialog } from '../../components/AppDialog';
import { useLeaveWithoutSaving } from '../../features/business-details/useLeaveWithoutSaving';
import {
  AVAILABILITY_OPTS, NEW_CLIENTS_OPTS,
  BUFFER_OPTS, BOOKING_WINDOW_OPTS, MIN_NOTICE_OPTS, SLOT_INTERVAL_OPTS, MAX_PER_DAY_OPTS,
  REQUEST_WINDOW_OPTS, maxPerDayChoice, maxPerDayToSave,
} from '../../features/business-details/options';
import { EMERGENCY_BOOKINGS_ENABLED } from '../../constants/featureFlags';
import { ReleaseDayPicker, RELEASE_DAY_EXPLAINER } from '../../features/business-details/ReleaseDayPicker';
import { CalendarSyncCard } from '../../features/providers/CalendarSyncCard';
import { useAuth } from '../../contexts/AuthContext';
import { getLanguage } from '../../i18n/languageStore';

// The two ways a provider can limit how far ahead clients book.
type HorizonMode = 'rolling' | 'monthly';
const HORIZON_MODE_OPTS: { value: HorizonMode; label: string; sub: string }[] = [
  { value: 'rolling', get label() { return tr('providerProfile.ui.aSetTimeAhead'); }, get sub() { return tr('providerProfile.ui.clientsCanAlwaysBookUpTo'); } },
  { value: 'monthly', get label() { return tr('providerProfile.ui.aMonthAtATime'); }, get sub() { return tr('providerProfile.ui.nextMonthOpensForBookingOn'); } },
];

export default function SchedulingScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { isDarkMode } = useTheme();
  const { t } = useTranslation();
  const C = useBusinessPalette();
  // Calendar sync blocks booking times here, so it's for providers who take
  // bookings in CERVICED. A link-only provider can reach this screen from
  // Profile, but their calendar stays on the phone (DiaryCard on their Home).
  const { myBookingMode } = useAuth();

  const [providerId, setProviderId] = useState<string | null>(null);

  // Availability shape (moved from ServicesPricingScreen)
  const [availWindows, setAvailWindows]   = useState<string[]>([]);
  const [acceptsNew, setAcceptsNew]       = useState('yes');
  const [walkIns, setWalkIns]             = useState(false);
  const [groupBookings, setGroupBookings] = useState(false);

  // Booking rules (moved from ProviderAutomationsScreen)
  const [bufferMins, setBufferMins]             = useState('0');
  const [bookingWindowDays, setBookingWindowDays] = useState('60');
  // Monthly release. Edited here AND in Edit Profile (InfoRegScreen): both
  // write one stored value (automation_settings.scheduleReleaseDay, merged
  // in on save), which drives the booking limit (utils/bookingHorizon,
  // provider_last_bookable_date), the profile pill and the release message.
  // It replaces the rolling window, which stays saved so switching back
  // restores it. `releaseDay` survives a switch to 'rolling' so switching
  // back keeps the day picked. `loadedReleaseDay` is what was stored when
  // this screen opened: the save writes the day only if it changed, so an
  // unrelated save here never puts back an older day.
  const [horizonMode, setHorizonMode] = useState<HorizonMode>('rolling');
  const [releaseDay, setReleaseDay] = useState<number | null>(null);
  const [releasePickerOpen, setReleasePickerOpen] = useState(false);
  const [loadedReleaseDay, setLoadedReleaseDay] = useState<number | null>(null);
  // The time it opens (automation_settings.scheduleReleaseTime, UK time).
  // Same written-only-if-changed rule as the day.
  // null = not chosen yet. Switching to "A month at a time" starts with no day
  // and no time, and Save waits until both are picked, so a release day is
  // never saved by accident from a prefilled value.
  const [releaseTime, setReleaseTime] = useState<string | null>(null);
  const [loadedReleaseTime, setLoadedReleaseTime] = useState(DEFAULT_RELEASE_TIME);
  const release = horizonMode === 'monthly' && releaseDay != null && releaseTime != null
    ? { day: releaseDay, time: releaseTime }
    : null;
  const activeReleaseDay = release?.day ?? null;
  const releaseMissing = horizonMode === 'monthly' && release == null;
  const [minBookingNoticeHrs, setMinNotice]     = useState('0');
  const [slotIntervalMins, setSlotInterval]     = useState('60');
  const [maxBookingsPerDay, setMaxPerDay]       = useState('unlimited');
  // What's typed in the box under Custom; only read when Custom is picked.
  const [customMaxPerDay, setCustomMaxPerDay]   = useState('');

  // Emergency requests — one opt-in per booking rule above, so a provider who
  // will squeeze someone in after hours isn't also forced to open up the
  // holiday they blocked out. All default off.
  const [allowOutOfHours, setAllowOutOfHours]   = useState(false);
  const [allowBlockedDates, setAllowBlockedDates] = useState(false);
  const [allowShortNotice, setAllowShortNotice] = useState(false);
  const [allowBeyondWindow, setAllowBeyondWindow] = useState(false);
  // How far either side of THAT DAY's hours a request may be offered.
  // 'any' (stored NULL) is the default — see REQUEST_WINDOW_OPTS.
  const [requestBefore, setRequestBefore]       = useState('any');
  const [requestAfter, setRequestAfter]         = useState('any');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [toast, setToast]     = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const { showConfirm, DialogHost } = useAppDialog();
  const { leaveAfterSave } = useLeaveWithoutSaving({
    navigation,
    ready: !loading,
    showConfirm,
    form: {
      availWindows, acceptsNew, walkIns, groupBookings, bufferMins, bookingWindowDays,
      horizonMode, releaseDay, releaseTime, minBookingNoticeHrs, slotIntervalMins,
      maxBookingsPerDay, customMaxPerDay, allowOutOfHours, allowBlockedDates,
      allowShortNotice, allowBeyondWindow, requestBefore, requestAfter,
    },
  });

  useEffect(() => {
    (async () => {
      try {
        const context = await getMyProviderProfileContext();
        const profile = context?.profile ?? null;
        const m = (context?.userMetadata ?? {}) as {
          pa_buffer_mins?: string;
          pa_booking_window_days?: string;
          pa_min_booking_notice_hrs?: string;
          pa_slot_interval_mins?: string;
          pa_max_bookings_per_day?: string;
        };
        if (profile) {
          setProviderId(profile.id ?? null);
          setAvailWindows(profile.availability_windows ?? []);
          setAcceptsNew(profile.accepts_new_clients ?? 'yes');
          setWalkIns(profile.walk_ins_welcome ?? false);
          setGroupBookings(profile.group_bookings_available ?? false);
          // No user_metadata fallback for these — they were born on the
          // providers row and have never been mirrored anywhere else.
          setAllowOutOfHours(profile.allow_out_of_hours_requests ?? false);
          setAllowBlockedDates(profile.allow_blocked_date_requests ?? false);
          setAllowShortNotice(profile.allow_short_notice_requests ?? false);
          setAllowBeyondWindow(profile.allow_beyond_window_requests ?? false);
          setRequestBefore(profile.request_window_before_mins == null ? 'any' : String(profile.request_window_before_mins));
          setRequestAfter(profile.request_window_after_mins == null ? 'any' : String(profile.request_window_after_mins));
          const savedReleaseDay = toReleaseDay(profile.automation_settings?.scheduleReleaseDay);
          setReleaseDay(savedReleaseDay);
          setLoadedReleaseDay(savedReleaseDay);
          const savedReleaseTime = toReleaseTime(profile.automation_settings?.scheduleReleaseTime);
          // Only a provider who already has a release day has a time in use.
          setReleaseTime(savedReleaseDay != null ? savedReleaseTime : null);
          setLoadedReleaseTime(savedReleaseTime);
          setHorizonMode(savedReleaseDay != null ? 'monthly' : 'rolling');
        }
        // Same precedence as ProviderAutomationsScreen: the providers row is
        // the real answer (it's what gets enforced), user_metadata is only a
        // legacy fallback for accounts saved before the columns existed.
        setBufferMins(String(profile?.buffer_mins ?? m['pa_buffer_mins'] ?? '0'));
        setBookingWindowDays(String(profile?.booking_window_days ?? m['pa_booking_window_days'] ?? '60'));
        setMinNotice(String(profile?.min_booking_notice_hrs ?? m['pa_min_booking_notice_hrs'] ?? '0'));
        setSlotInterval(String(profile?.slot_interval_mins ?? m['pa_slot_interval_mins'] ?? '60'));
        // A number that isn't one of the presets opens on Custom, filled in.
        const cap = maxPerDayChoice(profile?.max_bookings_per_day ?? m['pa_max_bookings_per_day']);
        setMaxPerDay(cap.choice);
        setCustomMaxPerDay(cap.custom);
      } catch {
        flash(tr('providerProfile.scheduling.loadFailed'), 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function flash(message: string, type: 'success' | 'error') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  function toggleChip(list: string[], setList: (v: string[]) => void, val: string) {
    setList(list.includes(val) ? list.filter(x => x !== val) : [...list, val]);
  }

  // Only the release keys that changed here. Merged server-side so no other
  // automation_settings key is touched.
  const saveReleaseChanges = useCallback(async () => {
    const patch = releaseSettingsPatch(
      { day: loadedReleaseDay, time: loadedReleaseTime },
      { day: activeReleaseDay, time: release?.time ?? loadedReleaseTime },
    );
    if (!providerId || !patch) return;
    await mergeProviderAutomationSettings(providerId, patch.set, patch.remove);
  }, [providerId, loadedReleaseDay, loadedReleaseTime, activeReleaseDay, release?.time]);

  const handleSave = useCallback(async () => {
    if (!providerId) { flash('No provider profile found', 'error'); return; }
    if (releaseMissing) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      flash('Choose your release day and time before saving', 'error');
      setReleasePickerOpen(true);
      return;
    }

    const capInt = maxPerDayToSave(maxBookingsPerDay, customMaxPerDay);
    if (capInt == null) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      flash(tr('providerProfile.scheduling.maxPerDayCustomInvalid'), 'error');
      return;
    }

    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {

      await Promise.all([
        // Legacy mirror — kept in sync so a provider who saves here doesn't
        // see stale values if any older read path still falls back to it.
        updateCurrentUserMetadata({
            pa_buffer_mins:            bufferMins,
            pa_booking_window_days:    bookingWindowDays,
            pa_min_booking_notice_hrs: minBookingNoticeHrs,
            pa_slot_interval_mins:     slotIntervalMins,
            // The number itself, never the word 'custom'.
            pa_max_bookings_per_day:   capInt === 0 ? 'unlimited' : String(capInt),
        }),

        updateProviderContactDetails(providerId, {
          availability_windows: availWindows,
          accepts_new_clients: (acceptsNew as 'yes' | 'waitlist' | 'no') || null,
          walk_ins_welcome: walkIns,
          group_bookings_available: groupBookings,
        }),

        updateProviderScheduleSettings(providerId, {
          // Not `|| 60`: 0 is "Any time", and that used to save as 60 days.
          booking_window_days:    parseBookingWindowDays(bookingWindowDays),
          slot_interval_mins:     parseInt(slotIntervalMins, 10)    || 60,
          buffer_mins:            parseInt(bufferMins, 10)          || 0,
          min_booking_notice_hrs: parseInt(minBookingNoticeHrs, 10) || 0,
        }),

        updateProviderMaxBookingsPerDay(providerId, capInt),

        updateProviderRequestSettings(providerId, {
          allow_out_of_hours_requests:  allowOutOfHours,
          allow_blocked_date_requests:  allowBlockedDates,
          allow_short_notice_requests:  allowShortNotice,
          allow_beyond_window_requests: allowBeyondWindow,
          // 'any' is stored as NULL, not as a large number — "no ceiling" and
          // "a 24-hour ceiling" are different answers, and only NULL keeps
          // reading as the former if the slot grid ever changes.
          request_window_before_mins: requestBefore === 'any' ? null : parseInt(requestBefore, 10),
          request_window_after_mins:  requestAfter  === 'any' ? null : parseInt(requestAfter, 10),
        }),

        saveReleaseChanges(),

        // Ticks "Check your booking settings" on the setup checklist.
        // Never fails the save: a lost marker only leaves that row unticked.
        mergeProviderAutomationSettings(providerId, { schedulingSaved: true })
          .catch(err => logger.error('[Scheduling] setup marker save failed:', err)),
      ]);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      leaveAfterSave();
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      flash(toUserMessage(e, tr('providerProfile.common2.saveFailed'), 'SchedulingScreen.save'), 'error');
    } finally {
      setSaving(false);
    }
  }, [
    saveReleaseChanges, releaseMissing,
    providerId, availWindows, acceptsNew, walkIns, groupBookings,
    bufferMins, bookingWindowDays, minBookingNoticeHrs, slotIntervalMins,
    maxBookingsPerDay, customMaxPerDay, allowOutOfHours, allowBlockedDates, allowShortNotice,
    allowBeyondWindow, requestBefore, requestAfter, leaveAfterSave,
  ]);

  const chooseHorizonMode = (value: string) => {
    const mode: HorizonMode = value === 'monthly' ? 'monthly' : 'rolling';
    setHorizonMode(mode);
    // Nothing is filled in for them: open the picker so they choose the day
    // and time themselves. Until they do, Save stops and says so.
    if (mode === 'monthly' && (releaseDay == null || releaseTime == null)) {
      setReleasePickerOpen(true);
    }
  };

  // What a monthly release means right now, in dates — the wall clients hit.
  // Keyed on the day and time, not release, which is a new object each render.
  const releaseStatusDay = release?.day ?? null;
  const releaseStatusTime = release?.time ?? null;
  const releaseStatus = useMemo(() => {
    if (releaseStatusDay == null || releaseStatusTime == null) return null;
    const now = new Date();
    const openUntil = lastBookableDate({ schedule_release_day: releaseStatusDay, schedule_release_time: releaseStatusTime }, now);
    const next = nextReleaseMoment(releaseStatusDay, now, releaseStatusTime);
    if (!openUntil) return null;
    return `Clients can book up to ${formatShortDayDate(openUntil)}. The next month opens ${formatShortDayDate(next)} at ${formatTime12(next)}.`;
  }, [releaseStatusDay, releaseStatusTime]);

  if (loading) {
    return (
      <View style={[s.root, { backgroundColor: C.bg }]}>
        <SafeAreaView style={s.center}>
          <ActivityIndicator color={C.accent} size="large" />
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={[s.root, { backgroundColor: C.bg }]}>
      <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={s.safe} edges={['top']}>
        <View style={[s.header, { borderBottomColor: C.border }]}>
          <Text style={[s.headerTitle, { color: C.text }]}>{t('providerProfile.businessDetails.scheduling.title')}</Text>
          <TouchableOpacity
            style={[s.closeBtn, { backgroundColor: C.surface }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }}
            activeOpacity={0.5}
          >
            <Ionicons name="close" size={22} color={C.sub} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={[s.scrollContent, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {toast && <Toast message={toast.message} type={toast.type} />}

          {/* The calendar stays its own screen — this is a signpost to it, not
              a duplicate of it. Without this the two halves of "scheduling"
              would have no visible connection to each other. */}
          {/* backgroundColor/borderColor must be set inline: `s.card` bakes in
              the DARK palette as its static StyleSheet fallback, so without
              these the row renders near-black in light mode. */}
          <TouchableOpacity
            style={[s.card, { backgroundColor: C.card, borderColor: C.border, flexDirection: 'row', alignItems: 'center', gap: 13 }]}
            onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate('ProviderSchedule'); }}
            activeOpacity={0.7}
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent + '18' }}>
              <Ionicons name="calendar-outline" size={18} color={C.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'BakbakOne-Regular', fontSize: 15, letterSpacing: 0.3, color: C.text }}>
                {t('providerProfile.scheduling.hoursLink')}
              </Text>
              <Text style={{ fontFamily: 'Jura-VariableFont_wght', fontSize: 12, marginTop: 2, lineHeight: 16, color: C.sub }}>
                {t('providerProfile.scheduling.hoursLinkSub')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.sub} style={{ opacity: 0.5 }} />
          </TouchableOpacity>

          {myBookingMode !== 'external' && <CalendarSyncCard C={C} />}

          <Card
            title={t('providerProfile.scheduling.availability.title')}
            sub={t('providerProfile.scheduling.availability.sub')}
          >
            <SectionLabel text={t('providerProfile.scheduling.typicallyAvailable')} />
            <ChipGroup
              options={AVAILABILITY_OPTS}
              selected={availWindows}
              onToggle={v => toggleChip(availWindows, setAvailWindows, v)}
            />

            <View style={{ height: 18 }} />
            <SectionLabel text={t('providerProfile.scheduling.newClients')} />
            <RadioGroup options={NEW_CLIENTS_OPTS} value={acceptsNew} onChange={setAcceptsNew} />

            <View style={{ height: 14 }} />
            <ToggleRow label={t('providerProfile.scheduling.walkIns')} sub={t('providerProfile.scheduling.walkInsSub')} value={walkIns} onChange={setWalkIns} />
            <ToggleRow label={t('providerProfile.scheduling.groupBookings')} sub={t('providerProfile.scheduling.groupBookingsSub')} value={groupBookings} onChange={setGroupBookings} />
          </Card>

          <Card
            title={t('providerProfile.scheduling.rules.title')}
            sub={t('providerProfile.scheduling.rules.sub')}
          >
            <SectionLabel text={t('providerProfile.scheduling.buffer')} />
            <RadioGroup options={BUFFER_OPTS} value={bufferMins} onChange={setBufferMins} />

            <View style={{ height: 18 }} />
            <SectionLabel text={t('providerProfile.scheduling.interval')} />
            <RadioGroup options={SLOT_INTERVAL_OPTS} value={slotIntervalMins} onChange={setSlotInterval} />

            <View style={{ height: 18 }} />
            <SectionLabel text={t('providerProfile.scheduling.minNotice')} />
            <RadioGroup options={MIN_NOTICE_OPTS} value={minBookingNoticeHrs} onChange={setMinNotice} />

            <View style={{ height: 18 }} />
            <SectionLabel text={t('providerProfile.scheduling.bookingWindow')} />
            <RadioGroup options={HORIZON_MODE_OPTS} value={horizonMode} onChange={chooseHorizonMode} />
            <View style={{ height: 10 }} />
            {release ? (
              <>
                <Text style={[st.windowExplainer, { color: C.sub }]}>{RELEASE_DAY_EXPLAINER}</Text>
                <TouchableOpacity
                  style={[st.releaseDayRow, { backgroundColor: C.surface, borderColor: C.border }]}
                  onPress={() => { Haptics.selectionAsync().catch(() => {}); setReleasePickerOpen(true); }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={tr('providerProfile.ui.releaseDayA11y', { day: (getLanguage() === 'en' ? ordinalSuffix(release.day) : String(release.day)), time: releaseTimeLabel(release.time) })}
                >
                  <Ionicons name="calendar-outline" size={15} color={C.accent} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[st.releaseDayText, { color: C.text }]}>{tr('providerProfile.ui.releaseDay', { day: (getLanguage() === 'en' ? ordinalSuffix(release.day) : String(release.day)), time: releaseTimeLabel(release.time) })}</Text>
                    {releaseStatus && <Text style={[st.releaseDayHint, { color: C.text }]}>{releaseStatus}</Text>}
                    <Text style={[st.releaseDayHint, { color: C.sub }]}>
                      {t('providerProfile.ui.daysAfterThatAreGreyedOut')}
                    </Text>
                    <Text style={[st.releaseDayHint, { color: C.sub }]}>{t('providerProfile.ui.itSTheSameSettingAs')}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={C.sub} style={{ opacity: 0.6 }} />
                </TouchableOpacity>
              </>
            ) : releaseMissing ? (
              <>
                <Text style={[st.windowExplainer, { color: C.sub }]}>{RELEASE_DAY_EXPLAINER}</Text>
                <TouchableOpacity
                  style={[st.releaseDayRow, { backgroundColor: C.surface, borderColor: C.accent, borderStyle: 'dashed' }]}
                  onPress={() => { Haptics.selectionAsync().catch(() => {}); setReleasePickerOpen(true); }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={t('providerProfile.ui.chooseYourReleaseDayAndTime2')}
                >
                  <Ionicons name="calendar-outline" size={15} color={C.accent} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[st.releaseDayText, { color: C.text }]}>{t('providerProfile.ui.chooseYourReleaseDayAndTime')}</Text>
                    <Text style={[st.releaseDayHint, { color: C.sub }]}>{t('providerProfile.ui.youNeedToPickBothBefore')}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={C.sub} style={{ opacity: 0.6 }} />
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[st.windowExplainer, { color: C.sub }]}>
                  {rollingWindowExplainer(parseBookingWindowDays(bookingWindowDays))}
                </Text>
                <RadioGroup options={BOOKING_WINDOW_OPTS} value={bookingWindowDays} onChange={setBookingWindowDays} />
              </>
            )}

            <View style={{ height: 18 }} />
            <SectionLabel text={t('providerProfile.scheduling.maxPerDay')} />
            <RadioGroup options={MAX_PER_DAY_OPTS} value={maxBookingsPerDay} onChange={setMaxPerDay} />
            {maxBookingsPerDay === 'custom' && (
              <View style={{ marginTop: 10 }}>
                <Field
                  label={t('providerProfile.scheduling.maxPerDayCustom')}
                  value={customMaxPerDay}
                  onChange={v => setCustomMaxPerDay(v.replace(/\D/g, ''))}
                  placeholder={t('providerProfile.scheduling.maxPerDayCustomPlaceholder')}
                  keyboardType="decimal-pad"
                  maxLength={2}
                />
              </View>
            )}
          </Card>

          {/* Emergency / out-of-hours requests are pulled from the client app
              for now (EMERGENCY_BOOKINGS_ENABLED — see FUTURE_LOGIC.md). The
              opt-ins keep round-tripping through load/save so a provider's
              stored choices survive; the control is just hidden meanwhile. */}
          {EMERGENCY_BOOKINGS_ENABLED && (
          <Card
            title={t('providerProfile.scheduling.requests.title')}
            sub={t('providerProfile.scheduling.requests.sub')}
          >
            <ToggleRow
              label={t('providerProfile.scheduling.requests.outsideHours')}
              sub={t('providerProfile.scheduling.requests.outsideHoursSub')}
              value={allowOutOfHours}
              onChange={setAllowOutOfHours}
            />
            <ToggleRow
              label={t('providerProfile.scheduling.requests.blocked')}
              sub={t('providerProfile.scheduling.requests.blockedSub')}
              value={allowBlockedDates}
              onChange={setAllowBlockedDates}
            />
            <ToggleRow
              label={t('providerProfile.scheduling.requests.shortNotice')}
              sub={minBookingNoticeHrs === '0'
                ? t('providerProfile.scheduling.requests.shortNoticeNone')
                : t('providerProfile.scheduling.requests.shortNoticeSub', { hours: minBookingNoticeHrs })}
              value={allowShortNotice}
              onChange={setAllowShortNotice}
            />
            <ToggleRow
              label={t('providerProfile.scheduling.requests.beyond')}
              sub={horizonMode === 'monthly'
                ? t('providerProfile.ui.clientsCanAskForADate')
                : bookingWindowDays === '0'
                  ? "You take bookings any time ahead, so there's nothing for this to relax"
                  : `Clients can ask for a date beyond your ${bookingWindowDays}-day booking window`}
              value={allowBeyondWindow}
              onChange={setAllowBeyondWindow}
            />

            {/* Only means anything once out-of-hours requests are on: it
                measures from that day's opening and closing time, and the
                other three opt-ins aren't about the time of day. */}
            {allowOutOfHours && (
              <>
                <View style={{ height: 18 }} />
                <SectionLabel text={t('providerProfile.scheduling.requests.early')} />
                <RadioGroup options={REQUEST_WINDOW_OPTS} value={requestBefore} onChange={setRequestBefore} />

                <View style={{ height: 18 }} />
                <SectionLabel text={t('providerProfile.scheduling.requests.late')} />
                <RadioGroup options={REQUEST_WINDOW_OPTS} value={requestAfter} onChange={setRequestAfter} />

                <Text style={{ fontFamily: 'Jura-VariableFont_wght', fontSize: 12, lineHeight: 16, marginTop: 8, color: C.sub }}>
                  {t('providerProfile.scheduling.requests.measuredNote')}
                </Text>
              </>
            )}
          </Card>
          )}

          <SaveButton saving={saving} onPress={handleSave} />
        </ScrollView>
      </SafeAreaView>

      <ReleaseDayPicker
        visible={releasePickerOpen}
        value={releaseDay}
        time={releaseTime}
        onSelectTime={setReleaseTime}
        accentColor={C.accent}
        cardColor={C.card}
        textColor={C.text}
        subColor={C.sub}
        borderColor={C.border}
        onSelect={setReleaseDay}
        onClose={() => setReleasePickerOpen(false)}
      />
      <DialogHost />
    </View>
  );
}

const st = StyleSheet.create({
  releaseDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  releaseDayText: { flex: 1, fontFamily: 'BakbakOne-Regular', fontSize: 13 },
  releaseDayHint: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '500', fontSize: 12, lineHeight: 17 },
  windowExplainer: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '500', fontSize: 12, lineHeight: 17, marginBottom: 8 },
});
