/**
 * A client's booking on the website (www.cerviced.co/booking/<id>?k=<key>),
 * opened from "Manage booking" in their emails, for clients without the app
 * (user decision 2026-12-01). It shows the booking and lets them move it
 * (ManageBookingReschedule), cancel it, or withdraw a request the provider
 * hasn't answered, and fill in the provider's forms (ManageBookingForms), with the app's own wording (describeCancelRefund,
 * describeCancelConfirm) and the app's own rules: the server (manage-booking)
 * decides what's offered and acts as the client. Services booked together are
 * still moved by email.
 *
 * A cancel that would cost the client money needs a 6-digit code sent to their
 * account email first (the link alone can be forwarded); the server says when
 * (cancel.needsCode) and checks the code itself.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { SUPPORT_EMAIL, supportMailtoUrl } from '../constants/support';
import { describeCancelConfirm } from '../features/bookings/cancelConfirm';
import { formatNoticeWindow } from '../features/bookings/clientBookingPresentation';
import { describeCancelRefund } from '../features/bookings/paymentPresentation';
import { mapDbPaymentStatus } from '../features/bookings/paymentStatus';
import { tr } from '../i18n/translate';
import { cancelManagedBooking, getManagedBooking, ManageBookingError, sendManagedBookingCode } from '../services/databaseService';
import type { ManagedBooking } from '../services/databaseService';
import { formatLongDate, formatTime12Safe } from '../utils/dateUtils';
import { legalPageUrl } from '../utils/legalPage';
import { logger } from '../utils/logger';
import { useSiteColours } from './siteTheme';
import { useBrowserChromeColour } from './browserChrome';
import { ManageBookingForms } from './ManageBookingForms';
import { ManageBookingReschedule } from './ManageBookingReschedule';
import type { SiteColours } from './siteTheme';

type Load =
  | { kind: 'loading' }
  | { kind: 'problem'; title: string; body: string }
  | { kind: 'ready'; data: ManagedBooking };

const STATUS_LABEL: Record<string, string> = {
  pending: 'Request sent',
  confirmed: 'Confirmed',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'Missed',
};

function problemFor(error: unknown): { title: string; body: string } {
  if (error instanceof ManageBookingError && error.problem === 'link_expired') {
    return {
      title: 'This link has expired',
      body: `Booking links stop working after the appointment day. If you need help with this booking, email ${SUPPORT_EMAIL}.`,
    };
  }
  if (error instanceof ManageBookingError && error.problem === 'link_invalid') {
    return {
      title: 'We couldn’t open this booking',
      body: `This link isn’t complete. Open the newest email about your booking and tap Manage booking, or email ${SUPPORT_EMAIL}.`,
    };
  }
  return { title: 'We couldn’t load your booking', body: 'Please refresh the page and try again.' };
}

const KEY_STORE = 'cerviced-booking-key:';

/** The link's key, taken out of the address bar as soon as the page opens so
 *  it doesn't sit in history, bookmarks or a shared screenshot. It's kept in
 *  this tab's sessionStorage (gone when the tab closes) so a refresh still
 *  opens the booking. */
function useLinkKey(bookingId: string, fromUrl: string | null): string | null {
  const [key] = useState<string | null>(() => {
    try {
      if (fromUrl) {
        window.sessionStorage.setItem(KEY_STORE + bookingId, fromUrl);
        return fromUrl;
      }
      return window.sessionStorage.getItem(KEY_STORE + bookingId);
    } catch {
      return fromUrl;
    }
  });
  useEffect(() => {
    if (!fromUrl) return;
    try {
      window.history.replaceState(window.history.state, '', `/booking/${bookingId}`);
    } catch { /* The address stays as it was; the page still works. */ }
  }, [bookingId, fromUrl]);
  return key;
}

function gbp(amount: number): string {
  return `£${Math.max(0, amount).toFixed(2)}`;
}

export function ManageBookingPage({ bookingId, linkKey: keyFromUrl, openForm }: {
  bookingId: string;
  linkKey: string | null;
  /** From the form email's link: open on the form to fill in. */
  openForm: boolean;
}) {
  const colours = useSiteColours();
  useBrowserChromeColour(colours.bg, colours.isDark);
  const linkKey = useLinkKey(bookingId, keyFromUrl);
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  // The emailed code, for a cancel that would cost money.
  const [codeAskedByServer, setCodeAskedByServer] = useState(false);
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');

  const read = useCallback(async () => {
    try {
      const data = await getManagedBooking(bookingId, linkKey);
      setLoad({ kind: 'ready', data });
    } catch (err) {
      if (!(err instanceof ManageBookingError)) logger.error('[ManageBookingPage] loading the booking failed:', err);
      setLoad({ kind: 'problem', ...problemFor(err) });
    }
  }, [bookingId, linkKey]);

  useEffect(() => { void read(); }, [read]);

  const data = load.kind === 'ready' ? load.data : null;

  // The app's own words for what happens to the money, worked out before the
  // cancel so they describe the booking as it was agreed.
  const cancelRefund = useMemo(() => {
    if (!data) return null;
    return describeCancelRefund(
      {
        paymentStatus: mapDbPaymentStatus(data.booking.paymentStatus),
        amountPaid: data.booking.amountPaid,
        refundedAmount: data.booking.refundedAmount,
        depositAmount: data.booking.depositAmount,
        providerName: data.booking.providerName,
      },
      {
        policyApplies: data.cancel.policyApplies,
        depositNonRefundable: data.cancel.depositNonRefundable,
        lateCancelFeePence: data.cancel.lateCancelFeePence,
      },
    );
  }, [data]);

  const confirmCopy = useMemo(() => {
    if (!data) return null;
    return describeCancelConfirm({
      serviceName: data.booking.serviceName,
      providerName: data.booking.providerName,
      policyApplies: data.cancel.policyApplies,
      isPastWindow: data.cancel.isPastWindow,
      noticeWindowText: formatNoticeWindow(data.cancel.noticeHours),
      depositNonRefundable: data.cancel.depositNonRefundable,
      cancelRefund,
    });
  }, [data, cancelRefund]);

  const needsCode = !!data && (data.cancel.needsCode || codeAskedByServer);

  const sendCode = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const { emailHint } = await sendManagedBookingCode(bookingId, linkKey);
      setCode('');
      setCodeSentTo(emailHint);
    } catch (err) {
      if (err instanceof ManageBookingError && err.problem === 'code_rate_limited') {
        setError('Too many tries. Please wait a minute and try again.');
      } else {
        logger.error('[ManageBookingPage] sending the code failed:', err);
        setError('We couldn’t send the code. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }, [bookingId, linkKey]);

  const cancel = useCallback(async () => {
    if (needsCode && code.length !== 6) {
      setError('Enter the 6-digit code from the email.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await cancelManagedBooking(bookingId, linkKey, needsCode ? code : undefined);
      setConfirming(false);
      setDoneMessage(cancelRefund?.doneMessage ?? 'Your appointment has been cancelled successfully.');
      await read();
    } catch (err) {
      if (err instanceof ManageBookingError && err.problem === 'code_required') {
        // It became a late cancel since the page loaded: check it's them first.
        setCodeAskedByServer(true);
        setError('Cancelling now costs you money, so we need to check it’s you. Send a code to your email.');
      } else if (err instanceof ManageBookingError && err.problem === 'code_invalid') {
        setError('That code didn’t work. Check it, or send a new one.');
      } else if (err instanceof ManageBookingError && err.problem === 'cannot_cancel') {
        // cancel_own_booking's own guard, written for clients, or the page was stale.
        setError(err.message !== 'cannot_cancel' ? err.message : 'This booking can’t be cancelled now.');
        await read();
      } else {
        logger.error('[ManageBookingPage] cancelling failed:', err);
        setError('We couldn’t cancel your booking. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }, [bookingId, linkKey, cancelRefund, read, needsCode, code]);

  return (
    <ScrollView style={{ backgroundColor: colours.bg }} contentContainerStyle={styles.scroll}>
      <TouchableOpacity onPress={() => window.location.assign('/')} accessibilityRole="link">
        <Text style={[styles.wordmark, { color: colours.text }]}>CERVICED</Text>
      </TouchableOpacity>

      {load.kind === 'loading' ? <ActivityIndicator color={colours.text} style={styles.loading} /> : null}

      {load.kind === 'problem' ? (
        <View style={styles.column}>
          <Text style={[styles.title, { color: colours.text }]} accessibilityRole="header">{load.title}</Text>
          <Text style={[styles.body, { color: colours.sub }]}>{load.body}</Text>
        </View>
      ) : null}

      {data && confirmCopy ? (
        <View style={styles.column}>
          <Text style={[styles.eyebrow, { color: colours.sub }]}>YOUR BOOKING</Text>
          <Text style={[styles.title, { color: colours.text }]} accessibilityRole="header">{data.booking.serviceName}</Text>
          <Text style={[styles.body, { color: colours.sub }]}>with {data.booking.providerName}</Text>

          {doneMessage ? <Notice colours={colours} text={doneMessage} /> : null}
          {openForm && !doneMessage && data.forms.length === 0 ? (
            <Notice colours={colours} text="There’s no form waiting to be filled in." />
          ) : null}

          <ManageBookingForms
            bookingId={bookingId}
            linkKey={linkKey}
            providerName={data.booking.providerName}
            forms={data.forms}
            colours={colours}
            startOpen={openForm}
            onSent={message => { setError(null); setDoneMessage(message); void read(); }}
          />

          <View style={[styles.card, { backgroundColor: colours.card, borderColor: colours.border }]}>
            <Row colours={colours} label="Status" value={STATUS_LABEL[data.booking.status] ?? data.booking.status} first />
            <Row
              colours={colours}
              label="When"
              value={`${formatLongDate(data.booking.date)} at ${formatTime12Safe(data.booking.time) ?? data.booking.time}`}
            />
            <Row
              colours={colours}
              label="Where"
              value={data.booking.location.kind === 'not_yet'
                ? 'Shared before your appointment'
                : data.booking.location.kind === 'mobile'
                  ? `${data.booking.providerName} comes to you: ${data.booking.location.address}`
                  : data.booking.location.address}
            />
            <Row colours={colours} label="Reference" value={data.booking.reference} />
            <Row
              colours={colours}
              label="Paid"
              value={data.booking.refundedAmount > 0
                ? `${gbp(data.booking.amountPaid)} of ${gbp(data.booking.total)}, ${gbp(data.booking.refundedAmount)} refunded`
                : `${gbp(data.booking.amountPaid)} of ${gbp(data.booking.total)}`}
            />
          </View>

          {!confirming ? (
            <ManageBookingReschedule
              bookingId={bookingId}
              linkKey={linkKey}
              data={data}
              colours={colours}
              onChanged={message => { setError(null); setDoneMessage(message); void read(); }}
            />
          ) : null}

          {data.booking.groupCount > 1 && data.cancel.action ? (
            <Text style={[styles.small, { color: colours.sub }]}>
              This is one of {data.booking.groupCount} services booked together. Cancelling here cancels this one only.
            </Text>
          ) : null}

          {data.cancel.action && !confirming ? (
            <TouchableOpacity
              onPress={() => { setError(null); setConfirming(true); }}
              style={[styles.outlineButton, { borderColor: colours.border }]}
              accessibilityRole="button"
              activeOpacity={0.7}
            >
              <Text style={[styles.outlineButtonText, { color: colours.danger }]}>
                {data.cancel.action === 'withdraw' ? tr('clientBooking.detail.declineRequest') : tr('common.cancel')}
              </Text>
            </TouchableOpacity>
          ) : null}

          {confirming ? (
            <View style={[styles.card, { backgroundColor: colours.card, borderColor: colours.border }]}>
              <Text style={[styles.confirmTitle, { color: colours.text }]}>
                {confirmCopy.warning ? '⚠️ ' : ''}{confirmCopy.title}
              </Text>
              <Text style={[styles.body, { color: confirmCopy.emphasiseBody ? colours.text : colours.sub }, confirmCopy.emphasiseBody && styles.bold]}>
                {confirmCopy.body}
              </Text>
              <Text style={[styles.small, { color: colours.sub }]}>
                {data.providerHandle ? (
                  <>
                    <Text style={[styles.link, { color: colours.text }]} onPress={() => void Linking.openURL(`/@${data.providerHandle}`)} accessibilityRole="link">
                      {data.booking.providerName}’s cancellation policy
                    </Text>
                    {' · '}
                  </>
                ) : null}
                <Text style={[styles.link, { color: colours.text }]} onPress={() => void Linking.openURL(legalPageUrl('terms'))} accessibilityRole="link">
                  Terms of Service
                </Text>
              </Text>
              {needsCode ? (
                codeSentTo ? (
                  <View style={styles.codeBlock}>
                    <Text style={[styles.small, { color: colours.sub }]}>Enter the 6-digit code we sent to {codeSentTo}.</Text>
                    <TextInput
                      style={[styles.codeInput, { color: colours.text, borderColor: colours.border, backgroundColor: colours.bg }]}
                      value={code}
                      onChangeText={typed => setCode(typed.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      autoComplete="one-time-code"
                      textContentType="oneTimeCode"
                      placeholder="000000"
                      placeholderTextColor={colours.sub}
                      accessibilityLabel="6-digit code"
                      autoFocus
                    />
                    <Text style={[styles.link, styles.small, { color: colours.text }]} onPress={() => { if (!busy) void sendCode(); }} accessibilityRole="button">
                      Send a new code
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.small, { color: colours.sub }]}>
                    Cancelling now costs you money, so we’ll email you a code to check it’s you.
                  </Text>
                )
              ) : null}
              <View style={styles.confirmButtons}>
                <TouchableOpacity
                  onPress={() => setConfirming(false)}
                  disabled={busy}
                  style={[styles.confirmButton, { borderColor: colours.border }]}
                  accessibilityRole="button"
                  activeOpacity={0.7}
                >
                  <Text style={[styles.confirmButtonText, { color: colours.text }]}>{confirmCopy.keepLabel}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void (needsCode && !codeSentTo ? sendCode() : cancel())}
                  disabled={busy}
                  style={[styles.confirmButton, styles.dangerButton]}
                  accessibilityRole="button"
                  activeOpacity={0.7}
                >
                  {busy ? <ActivityIndicator color="#FFFFFF" /> : (
                    <Text style={[styles.confirmButtonText, { color: '#FFFFFF' }]}>
                      {needsCode && !codeSentTo ? 'Send code' : confirmCopy.confirmLabel}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {error ? <Text style={[styles.error, { color: colours.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null}

          {data.cancel.action && data.booking.groupCount > 1 ? (
            <Text style={[styles.small, { color: colours.sub }]}>
              To move services booked together, email{' '}
              <Text style={[styles.link, { color: colours.text }]} onPress={() => void Linking.openURL(supportMailtoUrl(`Booking ${data.booking.reference}`))} accessibilityRole="link">
                {SUPPORT_EMAIL}
              </Text>
              .
            </Text>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

function Row({ colours, label, value, first = false }: { colours: SiteColours; label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.row, !first && { borderTopColor: colours.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <Text style={[styles.rowLabel, { color: colours.sub }]}>{label.toUpperCase()}</Text>
      <Text style={[styles.rowValue, { color: colours.text }]}>{value}</Text>
    </View>
  );
}

function Notice({ colours, text }: { colours: SiteColours; text: string }) {
  return (
    <View style={[styles.notice, { borderLeftColor: colours.button, backgroundColor: colours.card }]} accessibilityLiveRegion="polite">
      <Text style={[styles.body, { color: colours.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 16, paddingTop: 28, paddingBottom: 48 },
  wordmark: { fontFamily: 'BakbakOne-Regular', fontSize: 22, letterSpacing: 1.76, marginBottom: 32 },
  loading: { marginTop: 40 },
  column: { width: '100%', maxWidth: 480, gap: 12 },
  eyebrow: { fontFamily: 'BakbakOne-Regular', fontSize: 11, letterSpacing: 2.4 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 26, lineHeight: 32 },
  body: { fontFamily: 'Jura-VariableFont_wght', fontSize: 16, lineHeight: 24 },
  bold: { fontWeight: '700' },
  small: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, lineHeight: 21 },
  link: { fontWeight: '700', textDecorationLine: 'underline' },
  card: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 6, gap: 6 },
  row: { paddingVertical: 12, gap: 3 },
  rowLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 10, letterSpacing: 2.2 },
  rowValue: { fontFamily: 'Jura-VariableFont_wght', fontSize: 16, fontWeight: '700', lineHeight: 23 },
  notice: { borderLeftWidth: 3, borderRadius: 12, padding: 14 },
  outlineButton: { borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  outlineButtonText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  confirmTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 18, paddingTop: 12 },
  confirmButtons: { flexDirection: 'row', gap: 10, paddingVertical: 12 },
  confirmButton: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  dangerButton: { backgroundColor: '#F44336', borderColor: '#F44336' },
  confirmButtonText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  error: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14 },
  codeBlock: { gap: 8, paddingTop: 4 },
  codeInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 22, letterSpacing: 8, textAlign: 'center' },
});
