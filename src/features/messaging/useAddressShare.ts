/**
 * "Send my address" in a client's chat with a mobile provider: which booking
 * the address is for, the address itself, and sending it.
 *
 * Everything here belongs to the provider it was loaded or opened for. The
 * chat screen can be reused for another provider (a notification or Becca
 * opens their chat in place), and the policy, the open sheet, its bookings and
 * the typed address must not follow: Send would post this client's address
 * into the other provider's chat.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getClientBookingsForAddressShare,
  getProviderAddressPolicy,
  insertProviderNotification,
  setBookingClientAddress,
  type ClientBookingSummary,
  type ProviderAddressPolicy,
} from '../../services/databaseService';
import { logger } from '../../utils/logger';
import { tr } from '../../i18n';

export function useAddressShare({
  providerId,
  postMessage,
  onSendFailed,
}: {
  providerId: string | undefined;
  /** Posts into the chat that is open for `providerId`. */
  postMessage: (text: string) => Promise<void>;
  onSendFailed: () => void;
}) {
  const [policy, setPolicy] = useState<{
    providerId: string;
    policy: ProviderAddressPolicy | null;
  } | null>(null);
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  // Switching provider closes the sheet outright (React's "adjust state when
  // a prop changes" pattern), so coming back doesn't reopen it either.
  const [sheetProvider, setSheetProvider] = useState(providerId);
  if (sheetProvider !== providerId) {
    setSheetProvider(providerId);
    setSheetFor(null);
  }
  // Each bookings load is numbered; one that lands after a newer load, or
  // after the chat moved to another provider, is dropped.
  const loadSeq = useRef(0);
  useEffect(() => {
    loadSeq.current += 1;
  }, [providerId]);
  const [bookings, setBookings] = useState<ClientBookingSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ClientBookingSummary | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!providerId) return;
    // Policy only: this is the client's side, and only business_type is
    // needed to offer the address.
    getProviderAddressPolicy(providerId)
      .then((row) => setPolicy({ providerId, policy: row }))
      .catch((err) => logger.error('[ProviderChat] address policy load failed:', err));
  }, [providerId]);

  const isMobileProvider =
    policy !== null && policy.providerId === providerId && policy.policy?.business_type === 'mobile';
  const visible = sheetFor !== null && sheetFor === providerId;

  const open = useCallback(async () => {
    if (!providerId || !isMobileProvider) return;
    loadSeq.current += 1;
    const seq = loadSeq.current;
    setSheetFor(providerId);
    setLoading(true);
    setBookings([]);
    setSelected(null);
    setText('');
    try {
      const rows = await getClientBookingsForAddressShare(providerId);
      if (seq !== loadSeq.current) return;
      setBookings(rows);
      const [only] = rows;
      if (rows.length === 1 && only) {
        setSelected(only);
        setText(only.client_address ?? '');
      }
    } catch (err) {
      logger.error('[ProviderChat] address bookings load failed:', err);
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [providerId, isMobileProvider]);

  const close = useCallback(() => setSheetFor(null), []);

  const select = useCallback((booking: ClientBookingSummary) => {
    setSelected(booking);
    setText(booking.client_address ?? '');
  }, []);

  const send = useCallback(async () => {
    const address = text.trim();
    if (!address || !selected || sending || !providerId) return;
    // Only ever into the chat of the provider the sheet was opened for, with
    // one of the bookings it listed for them.
    if (!visible || !bookings.some((b) => b.id === selected.id)) return;

    setSending(true);
    try {
      await setBookingClientAddress(selected.id, address);
      await postMessage(`📍 Sent my address for ${selected.service_name_snapshot}: ${address}`);
      insertProviderNotification({
        provider_id: providerId,
        type: 'new_message',
        title: tr('clientAccount.chat.addressReceived'),
        message: tr('clientAccount.chat.addressReceivedBody', { service: selected.service_name_snapshot }),
        priority: 'medium',
        is_actionable: false,
        booking_id: selected.id,
      }).catch((err) => logger.error('[ProviderChat] address notification failed:', err));
      setSheetFor(null);
    } catch (err) {
      logger.error('[ProviderChat] send address failed:', err);
      onSendFailed();
    }
    setSending(false);
  }, [text, selected, sending, providerId, visible, bookings, postMessage, onSendFailed]);

  return { isMobileProvider, visible, open, close, loading, bookings, selected, select, text, setText, sending, send };
}
