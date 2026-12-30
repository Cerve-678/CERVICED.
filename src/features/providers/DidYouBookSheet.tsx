// src/features/providers/DidYouBookSheet.tsx
// Shown on a link-only provider's profile when the client closes that
// provider's own booking page. Two steps in one sheet:
//   1. "Did you book with X?" — Yes, I booked / Not yet
//   2. "When is it?" — a month calendar, a time wheel and what they're
//      having → Add to my bookings
// The entry is the client's own note (client_external_bookings). CERVICED
// doesn't handle the booking itself, and the sheet says so before they add.
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LogoCircle } from '../../components/FramedLogo';
import type { LogoFraming } from '../../types/database';
import { isDarkColor } from '../../constants/providerThemes';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import { useSystemBottomInset } from '../../utils/bottomSafeGap';
import { dateToYMD, formatShortDayDate, formatTime12 } from '../../utils/dateUtils';
import { EXTERNAL_BOOKING_DISCLAIMER } from '../bookings/externalBookings';
import { readableSheet } from '../../constants/readableWidth';
import { useTranslation } from '../../i18n';
import { MonthDayGrid } from './MonthDayGrid';
import { TimeWheel } from './TimeWheel';
import {
  DEFAULT_WHEEL_MINUTES,
  minutesToHHMM,
  startOfDay,
  startOfMonth,
} from './whenIsItDates';

export interface DidYouBookResult {
  bookingDate: string;
  startTime: string;
  serviceLabel: string;
}

interface DidYouBookSheetProps {
  visible: boolean;
  providerName: string;
  logoUrl: string | null;
  /** How the provider framed their circle logo in Info Reg. */
  logoFraming?: LogoFraming | null | undefined;
  /** Speciality chips from the provider's profile, offered as "what are you
   *  having". "Something else" is always there too. */
  services: readonly string[];
  accentColor: string;
  tokens: { text: string; sub: string; border: string; surface: string; bg: string };
  /** Resolves when the entry is saved; throw to keep the sheet open. */
  onSubmit: (result: DidYouBookResult) => Promise<void>;
  onClose: () => void;
}

const SOMETHING_ELSE = '__something_else__';

export const DidYouBookSheet: React.FC<DidYouBookSheetProps> = ({
  visible,
  providerName,
  logoUrl,
  logoFraming,
  services,
  accentColor,
  tokens,
  onSubmit,
  onClose,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const bottomInset = useSystemBottomInset();
  const { t } = useTranslation();
  const onAccent = isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740';

  const [step, setStep] = useState<'ask' | 'details'>('ask');
  // Fresh per open (the caller remounts with a new key), so "today" is the
  // day the sheet opened.
  const [today] = useState<Date>(() => startOfDay(new Date()));
  const [day, setDay] = useState<Date>(today);
  const [month, setMonth] = useState<Date>(() => startOfMonth(today));
  const [minutes, setMinutes] = useState<number>(DEFAULT_WHEEL_MINUTES);
  // Fresh state per open: the caller remounts this sheet (a new `key`) each
  // time it shows it, rather than resetting state from an effect.
  const [service, setService] = useState<string | null>(() => (services.length === 1 ? services[0] ?? null : null));
  const [otherService, setOtherService] = useState('');
  const [saving, setSaving] = useState(false);

  // Stable colour sets, so the calendar and the wheel (both memoised) skip
  // the re-render the sheet does when the time or treatment changes.
  const gridColors = useMemo(
    () => ({ text: tokens.text, sub: tokens.sub, accent: accentColor, onAccent, card: tokens.surface }),
    [tokens.text, tokens.sub, tokens.surface, accentColor, onAccent],
  );
  const wheelColors = useMemo(
    () => ({ text: tokens.text, line: tokens.border, card: tokens.surface }),
    [tokens.text, tokens.border, tokens.surface],
  );

  const serviceLabel = service === SOMETHING_ELSE ? otherService.trim() : service ?? '';
  const canSubmit = serviceLabel.length > 0 && serviceLabel.length <= 80 && !saving;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      await onSubmit({
        bookingDate: dateToYMD(day),
        startTime: minutesToHHMM(minutes),
        serviceLabel,
      });
    } catch {
      // The caller has already told the client what went wrong.
      setSaving(false);
    }
  };

  const chip = (label: string, selected: boolean, onPress: () => void, dashed = false) => (
    <TouchableOpacity
      key={label}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { borderColor: tokens.border, backgroundColor: tokens.surface },
        dashed && styles.chipDashed,
        selected && { backgroundColor: accentColor, borderColor: accentColor },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? onAccent : dashed ? tokens.sub : tokens.text }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const initials = providerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={step === 'ask' ? onClose : undefined}>
        {/* KeyboardDismissView, not a bare KeyboardAvoidingView: this used
            no avoidance at all on Android, and the app is edge-to-edge there,
            so the keyboard sat over the "Something else" field. */}
        <KeyboardDismissView style={styles.keyboardAvoidingView}>
          <Pressable
            style={[
              styles.sheet,
              step === 'details' && styles.detailsSheet,
              { backgroundColor: tokens.bg, paddingBottom: bottomInset + 20 },
            ]}
            onPress={e => e.stopPropagation()}
          >
            <View style={[styles.grabber, { backgroundColor: tokens.border }]} />

            {step === 'ask' ? (
              <>
                <View style={styles.askHeader}>
                  {logoUrl ? (
                    <LogoCircle uri={logoUrl} framing={logoFraming} style={styles.logo} />
                  ) : (
                    <View style={[styles.logo, { backgroundColor: accentColor }]}>
                      <Text style={[styles.logoInitials, { color: onAccent }]}>{initials}</Text>
                    </View>
                  )}
                  <Text style={[styles.askTitle, { color: tokens.text }]}>
                    {t('providerProfile.didYouBook.askTitle', { name: providerName })}
                  </Text>
                </View>
                <Text style={[styles.askSub, { color: tokens.sub }]}>
                  {t('providerProfile.didYouBook.askSub', { name: providerName })}
                </Text>
                <TouchableOpacity
                  style={[styles.primaryButton, { backgroundColor: accentColor }]}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setStep('details'); }}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.primaryButtonText, { color: onAccent }]}>{t('providerProfile.didYouBook.yes')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.secondaryButton, { borderColor: tokens.border }]}
                  onPress={onClose}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.secondaryButtonText, { color: tokens.text }]}>{t('providerProfile.didYouBook.notYet')}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.detailsBody}>
                <ScrollView
                  style={styles.detailsScroll}
                  contentContainerStyle={styles.detailsContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.detailsHeader}>
                    <View style={styles.detailsHeading}>
                      <Text style={[styles.detailsTitle, { color: tokens.text }]}>{t('providerProfile.didYouBook.whenTitle')}</Text>
                      <Text style={[styles.detailsProvider, { color: tokens.sub }]} numberOfLines={1}>
                        {t('providerProfile.didYouBook.withName', { name: providerName })}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={onClose}
                      style={[styles.closeButton, { borderColor: tokens.border, backgroundColor: tokens.surface }]}
                      accessibilityLabel={t('providerProfile.didYouBook.close')}
                      accessibilityRole="button"
                    >
                      <Ionicons name="close" size={18} color={tokens.text} />
                    </TouchableOpacity>
                  </View>

                  <MonthDayGrid
                    month={month}
                    selected={day}
                    today={today}
                    onSelect={setDay}
                    onMonthChange={setMonth}
                    colors={gridColors}
                  />

                  <View style={styles.timeRow}>
                    <View style={styles.wheelBox}>
                      <TimeWheel
                        value={minutes}
                        onChange={setMinutes}
                        colors={wheelColors}
                      />
                    </View>
                    <View style={styles.yourDay}>
                      <Text style={[styles.label, styles.yourDayLabel, { color: tokens.sub }]}>{t('providerProfile.didYouBook.yourDay')}</Text>
                      <Text style={[styles.yourDayDate, { color: tokens.text }]}>{formatShortDayDate(day)}</Text>
                      <Text style={[styles.yourDayTime, { color: tokens.sub }]}>{formatTime12(minutesToHHMM(minutes))}</Text>
                    </View>
                  </View>

                  <Text style={[styles.label, { color: tokens.sub }]}>{t('providerProfile.didYouBook.whatService')}</Text>
                  <View style={styles.chipWrap}>
                    {services.map(label => chip(label, service === label, () => setService(label)))}
                    {chip(t('providerProfile.didYouBook.somethingElse'), service === SOMETHING_ELSE, () => setService(SOMETHING_ELSE), true)}
                  </View>
                  {service === SOMETHING_ELSE && (
                    <TextInput
                      value={otherService}
                      onChangeText={setOtherService}
                      placeholder={t('providerProfile.didYouBook.otherPlaceholder')}
                      placeholderTextColor={tokens.sub}
                      maxLength={80}
                      autoFocus
                      style={[styles.input, { borderColor: tokens.border, color: tokens.text, backgroundColor: tokens.surface }]}
                    />
                  )}
                </ScrollView>

                <View style={styles.footer}>
                  <TouchableOpacity
                    style={[styles.primaryButton, { backgroundColor: accentColor }, !canSubmit && styles.disabled]}
                    onPress={handleSubmit}
                    disabled={!canSubmit}
                    activeOpacity={0.85}
                  >
                    {saving ? (
                      <ActivityIndicator color={onAccent} />
                    ) : (
                      <Text style={[styles.primaryButtonText, { color: onAccent }]}>{t('providerProfile.didYouBook.add')}</Text>
                    )}
                  </TouchableOpacity>
                  <Text style={[styles.footerNote, { color: tokens.sub }]}>{EXTERNAL_BOOKING_DISCLAIMER}</Text>
                </View>
              </View>
            )}
          </Pressable>
        </KeyboardDismissView>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  keyboardAvoidingView: { flex: 1, justifyContent: 'flex-end' },
  sheet: { ...readableSheet, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, maxHeight: '92%' },
  // A defined height gives the details ScrollView a real viewport. Without
  // one it measures at its content height, so the final button can be pushed
  // beneath the bottom edge on smaller devices.
  detailsSheet: { height: '92%' },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginBottom: 14 },
  askHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  logo: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoInitials: { fontFamily: 'BakbakOne-Regular', fontSize: 18 },
  askTitle: { flex: 1, fontFamily: 'BakbakOne-Regular', fontSize: 22, lineHeight: 27 },
  askSub: { fontFamily: 'Jura-VariableFont_wght', fontSize: 15, lineHeight: 22, marginTop: 12, marginBottom: 18 },
  primaryButton: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryButtonText: { fontFamily: 'BakbakOne-Regular', fontSize: 15, letterSpacing: 1.5 },
  secondaryButton: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginTop: 10 },
  secondaryButtonText: { fontFamily: 'BakbakOne-Regular', fontSize: 15, letterSpacing: 1.5 },
  detailsBody: { flex: 1, minHeight: 0 },
  detailsScroll: { flex: 1, minHeight: 0 },
  detailsContent: { paddingBottom: 12 },
  detailsHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
  detailsHeading: { flex: 1, minWidth: 0 },
  detailsTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 28, lineHeight: 34 },
  closeButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  detailsProvider: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, fontWeight: '700', marginTop: 2 },
  label: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginBottom: 8 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, marginBottom: 18 },
  wheelBox: { flex: 1 },
  yourDay: { width: 118, gap: 4 },
  yourDayLabel: { marginBottom: 2 },
  yourDayDate: { fontFamily: 'BakbakOne-Regular', fontSize: 20, lineHeight: 25 },
  yourDayTime: { fontFamily: 'Jura-VariableFont_wght', fontSize: 15, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipDashed: { borderStyle: 'dashed' },
  chipText: { fontFamily: 'Jura-VariableFont_wght', fontSize: 13, fontWeight: '700' },
  input: { height: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 15, marginBottom: 8 },
  footer: { paddingTop: 10, gap: 10 },
  footerNote: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12, lineHeight: 17, textAlign: 'center' },
  disabled: { opacity: 0.45 },
});
