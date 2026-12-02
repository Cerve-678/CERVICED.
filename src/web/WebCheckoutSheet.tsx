/**
 * The web's stand-in for the app's Cart. After the booking sheet's Confirm
 * step the client lands here: what they picked sits on top (with Change, back
 * into the same sheet) and the checkout steps go underneath. Drawn in the
 * sheet's own colours, the provider's card and accent, so it reads as the
 * next step of the same flow.
 */
import React, { useMemo, useRef } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { buildThemeTokens, isDarkColor } from '../constants/providerThemes';
import type { ProviderThemeTokens } from '../constants/providerThemes';
import { summarizeWebBooking } from './webBooking';
import type { WebBookingChoice } from './webBooking';

const SHEET_MAX_WIDTH = 480;

interface WebCheckoutSheetProps {
  visible: boolean;
  /** What's being booked. Kept by the page after closing, so the sheet still
   *  shows it while it slides away. */
  choice: WebBookingChoice | null;
  /** 'none' when the page swaps the booking sheet for this one, or back: one
   *  full-screen sheet replaces the other in place. Slide otherwise. */
  animationType?: 'slide' | 'none';
  /** Called once the sheet is on screen. */
  onShow?: () => void;
  providerName: string;
  accentColor: string;
  backgroundColor: string;
  onChange: () => void;
  onClose: () => void;
  /** The card is being confirmed: no closing or changing until it's settled. */
  locked?: boolean;
  /** Set once it has gone through ("Booked" / "Request sent"): the title, and
   *  the booking can't be changed from here any more. */
  doneTitle?: string | null;
  /** The current checkout step, drawn under the booking. */
  children?: (tokens: ProviderThemeTokens) => React.ReactNode;
}

export function WebCheckoutSheet({
  visible, choice, animationType = 'slide', onShow,
  providerName, accentColor, backgroundColor, onChange, onClose, locked = false, doneTitle = null, children,
}: WebCheckoutSheetProps) {
  const tokens = useMemo(
    () => buildThemeTokens(backgroundColor, backgroundColor, accentColor, backgroundColor),
    [backgroundColor, accentColor],
  );
  const latest = useMemo(() => (choice ? summarizeWebBooking(choice) : null), [choice]);
  // Keep drawing the last booking while the sheet slides away, rather than an
  // empty sheet.
  const lastSummary = useRef(latest);
  if (latest) lastSummary.current = latest;
  const summary = latest ?? lastSummary.current;
  // The same ink the booking sheet puts on its accent buttons.
  const onAccent = isDarkColor(accentColor) ? '#fff' : '#1B2740';

  return (
    <Modal visible={visible && summary !== null} animationType={animationType} onShow={onShow} transparent onRequestClose={locked ? undefined : onClose}>
      <View style={styles.overlay}>
        {summary ? (
          <View style={[styles.sheet, { backgroundColor }]}>
            <View style={[styles.header, { borderBottomColor: tokens.border }]}>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: tokens.text }]}>{doneTitle ?? 'Your booking'}</Text>
                <Text style={[styles.subtitle, { color: tokens.sub }]}>{providerName}</Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                disabled={locked}
                style={[styles.close, { backgroundColor: accentColor }, locked && styles.dim]}
                accessibilityRole="button"
                accessibilityLabel="Close"
                activeOpacity={0.8}
              >
                <Text style={[styles.closeText, { color: onAccent }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.body}>
              <View style={[styles.card, { backgroundColor: tokens.surface }]}>
                <View style={styles.cardText}>
                  <Text style={[styles.serviceName, { color: tokens.text }]}>{summary.serviceName}</Text>
                  <Text style={[styles.detail, { color: tokens.sub }]}>{summary.when}</Text>
                  {summary.addOns.map(addOn => (
                    <Text key={addOn.id} style={[styles.detail, { color: tokens.sub }]}>+ {addOn.name}</Text>
                  ))}
                </View>
                {doneTitle === null && !locked ? (
                  <TouchableOpacity onPress={onChange} accessibilityRole="button" hitSlop={8} activeOpacity={0.6}>
                    <Text style={[styles.changeText, { color: accentColor }]}>Change</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {children?.(tokens)}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  // The whole screen, like the booking sheet before it (BookingSheet on the
  // web): on a phone a sheet stopping short of the top left a strip of the
  // page showing above the payment form. A computer keeps the page's width.
  sheet: { flex: 1, width: '100%', maxWidth: SHEET_MAX_WIDTH, overflow: 'hidden' },
  header: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: { flex: 1, gap: 2 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 18 },
  subtitle: { fontSize: 13 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 15, fontWeight: '700' },
  dim: { opacity: 0.4 },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 16 },
  card: { borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardText: { flex: 1, gap: 3 },
  serviceName: { fontSize: 15, fontWeight: '700' },
  detail: { fontSize: 13 },
  changeText: { fontSize: 14, fontWeight: '700' },
});
