/**
 * Moving a booking on the website's booking page, for clients without the
 * app: the same steps as the app's RescheduleScreen, run through
 * manage-booking as the client.
 *  • Nothing in progress: pick a day and time from the provider's real open
 *    times (fetchRealRescheduleDates, the source the app uses) and ask for it.
 *  • Asked: say what was asked, and that the answer comes by email.
 *  • Offered: pick one of the provider's times, or turn them all down.
 * The server decides what's allowed (notice, cap, cooldown, same month) and
 * says why when it isn't; this only shows the choices.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { fetchRealRescheduleDates } from '../features/bookings/rescheduleAvailability';
import type { RescheduleSlotDay } from '../features/bookings/suggestedRescheduleSlots';
import {
  askToMoveManagedBooking,
  declineManagedBookingTimes,
  ManageBookingError,
  pickManagedBookingTime,
} from '../services/databaseService';
import type { ManagedBooking } from '../services/databaseService';
import { formatDayOrdinalShortMonth, formatTime12Safe } from '../utils/dateUtils';
import { logger } from '../utils/logger';
import type { SiteColours } from './siteTheme';

type Props = {
  bookingId: string;
  linkKey: string | null;
  data: ManagedBooking;
  colours: SiteColours;
  /** After a change: what to tell the client, then the page reads the booking again. */
  onChanged: (message: string) => void;
};

const time12 = (hhmm: string) => formatTime12Safe(hhmm) ?? hhmm;
const day = (date: string) => formatDayOrdinalShortMonth(date);

function failureMessage(err: unknown, fallback: string): string {
  if (err instanceof ManageBookingError && err.problem === 'cannot_reschedule' && err.message !== 'cannot_reschedule') {
    // The reschedule functions' own reasons, written for clients.
    return err.message;
  }
  if (!(err instanceof ManageBookingError)) logger.error('[ManageBookingReschedule] failed:', err);
  return fallback;
}

export function ManageBookingReschedule({ bookingId, linkKey, data, colours, onChanged }: Props) {
  const { booking, reschedule } = data;
  const provider = booking.providerName;
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<RescheduleSlotDay[] | null>(null);
  const [picked, setPicked] = useState<{ date: string; time: string } | null>(null);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The provider's open times, once the client opens the picker.
  useEffect(() => {
    if (!open || reschedule.state !== 'can_ask') return;
    let active = true;
    setDays(null);
    const sameMonth = (found: RescheduleSlotDay[]) => reschedule.sameMonth
      ? found.filter(d => d.date.slice(0, 7) === booking.date.slice(0, 7))
      : found;
    fetchRealRescheduleDates(
      reschedule.providerId,
      booking.date,
      () => active,
      found => { if (active) setDays(sameMonth(found)); },
      reschedule.serviceId ?? undefined,
    )
      .then(found => { if (active) setDays(sameMonth(found)); })
      .catch(err => {
        logger.error('[ManageBookingReschedule] loading open times failed:', err);
        if (active) setDays([]);
      });
    return () => { active = false; };
  }, [open, reschedule, booking.date]);

  const ask = useCallback(async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      await askToMoveManagedBooking(bookingId, linkKey, picked.date, picked.time);
      setOpen(false);
      onChanged(`Sent. We’ll email you when ${provider} answers.`);
    } catch (err) {
      setError(failureMessage(err, 'We couldn’t send that. Please try again.'));
    } finally {
      setBusy(false);
    }
  }, [bookingId, linkKey, picked, provider, onChanged]);

  const move = useCallback(async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      await pickManagedBookingTime(bookingId, linkKey, picked.date, picked.time);
      onChanged(`Moved. Your booking is now ${day(picked.date)} at ${time12(picked.time)}.`);
    } catch (err) {
      setError(failureMessage(err, 'We couldn’t move your booking. Please try again.'));
    } finally {
      setBusy(false);
    }
  }, [bookingId, linkKey, picked, onChanged]);

  const decline = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const { cancelled } = await declineManagedBookingTimes(bookingId, linkKey);
      setConfirmDecline(false);
      onChanged(cancelled
        ? 'Your booking has been cancelled, and any payment is being refunded in full.'
        : 'Your booking stays as it is.');
    } catch (err) {
      setError(failureMessage(err, 'We couldn’t send that. Please try again.'));
    } finally {
      setBusy(false);
    }
  }, [bookingId, linkKey, onChanged]);

  const chips = (list: RescheduleSlotDay[]) => list.map(d => (
    <View key={d.date} style={styles.day}>
      <Text style={[styles.dayLabel, { color: colours.sub }]}>{day(d.date).toUpperCase()}</Text>
      <View style={styles.chips}>
        {d.times.map(t => {
          const on = picked?.date === d.date && picked.time === t;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => { setError(null); setPicked({ date: d.date, time: t }); }}
              style={[styles.chip, { borderColor: on ? colours.text : colours.border, backgroundColor: on ? colours.text : 'transparent' }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, { color: on ? colours.bg : colours.text }]}>{time12(t)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  ));

  const primary = (label: string, onPress: () => void, enabled: boolean) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={!enabled || busy}
      style={[styles.primary, { backgroundColor: colours.button, opacity: enabled ? 1 : 0.5 }]}
      accessibilityRole="button"
      activeOpacity={0.8}
    >
      {busy ? <ActivityIndicator color={colours.onButton} /> : (
        <Text style={[styles.primaryText, { color: colours.onButton }]}>{label}</Text>
      )}
    </TouchableOpacity>
  );

  const errorLine = error
    ? <Text style={[styles.small, { color: colours.danger }]} accessibilityLiveRegion="polite">{error}</Text>
    : null;

  if (reschedule.state === 'asked') {
    const first = reschedule.asked[0];
    return (
      <View style={[styles.card, { backgroundColor: colours.card, borderColor: colours.border }]}>
        <Text style={[styles.cardTitle, { color: colours.text }]}>You asked to move it</Text>
        <Text style={[styles.small, { color: colours.sub }]}>
          {first ? `To ${day(first.date)}${first.time ? ` at ${time12(first.time)}` : ''}. ` : ''}
          We’ll email you when {provider} answers. Until then your booking stays as it is.
        </Text>
      </View>
    );
  }

  if (reschedule.state === 'offered') {
    return (
      <View style={[styles.card, { backgroundColor: colours.card, borderColor: colours.border }]}>
        <Text style={[styles.cardTitle, { color: colours.text }]}>
          {reschedule.byProvider ? `${provider} needs to move this booking` : `${provider} offered new times`}
        </Text>
        {reschedule.note ? (
          <Text style={[styles.small, { color: colours.text }]}>Note from {provider}: {reschedule.note}</Text>
        ) : null}
        <Text style={[styles.small, { color: colours.sub }]}>Pick one to move your booking.</Text>
        {chips(reschedule.offered)}
        {errorLine}
        {primary(picked ? `Move to ${day(picked.date)} at ${time12(picked.time)}` : 'Pick a time', () => void move(), !!picked)}
        {confirmDecline ? (
          <View style={styles.declineBox}>
            <Text style={[styles.small, { color: colours.text }]}>
              {reschedule.cancelIfDeclined
                ? `${provider} can’t keep your current time, so turning these down cancels your booking. Any payment is refunded in full.`
                : 'Your booking stays at its current time.'}
            </Text>
            <View style={styles.row}>
              <TouchableOpacity onPress={() => setConfirmDecline(false)} disabled={busy} accessibilityRole="button" activeOpacity={0.7}>
                <Text style={[styles.link, { color: colours.text }]}>Go back</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => void decline()} disabled={busy} accessibilityRole="button" activeOpacity={0.7}>
                <Text style={[styles.link, { color: colours.danger }]}>
                  {reschedule.cancelIfDeclined ? 'Turn down and cancel' : 'Turn them down'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity onPress={() => { setError(null); setConfirmDecline(true); }} accessibilityRole="button" activeOpacity={0.7}>
            <Text style={[styles.link, styles.center, { color: colours.text }]}>None of these work</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  if (reschedule.state !== 'can_ask') return null;

  if (!open) {
    return (
      <TouchableOpacity
        onPress={() => { setError(null); setPicked(null); setOpen(true); }}
        style={[styles.outline, { borderColor: colours.border }]}
        accessibilityRole="button"
        activeOpacity={0.7}
      >
        <Text style={[styles.outlineText, { color: colours.text }]}>Move to another time</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: colours.card, borderColor: colours.border }]}>
      <Text style={[styles.cardTitle, { color: colours.text }]}>Move to another time</Text>
      <Text style={[styles.small, { color: colours.sub }]}>
        Pick a time {provider} is free. They’ll confirm it or offer other times, and we’ll email you their answer.
        {reschedule.sameMonth ? ` ${provider} only moves bookings within the same month.` : ''}
      </Text>
      {days === null ? <ActivityIndicator color={colours.text} style={styles.loading} /> : null}
      {days !== null && days.length === 0 ? (
        <Text style={[styles.small, { color: colours.sub }]}>{provider} has no open times to move to just now.</Text>
      ) : null}
      {days ? chips(days) : null}
      {errorLine}
      {primary(picked ? `Ask for ${day(picked.date)} at ${time12(picked.time)}` : 'Pick a time', () => void ask(), !!picked)}
      <TouchableOpacity onPress={() => setOpen(false)} disabled={busy} accessibilityRole="button" activeOpacity={0.7}>
        <Text style={[styles.link, styles.center, { color: colours.text }]}>Keep my booking as it is</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 18, gap: 10 },
  cardTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 18 },
  small: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, lineHeight: 21 },
  link: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  center: { textAlign: 'center', paddingVertical: 6 },
  loading: { marginVertical: 12 },
  day: { gap: 6, paddingTop: 4 },
  dayLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 10, letterSpacing: 2.2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, fontWeight: '700' },
  primary: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: 4 },
  primaryText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  outline: { borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  outlineText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  declineBox: { gap: 8, paddingTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
