import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import { readableSheet } from '../../constants/readableWidth';
import { WAITLIST_HOLD_MINUTES } from '../../constants/waitlist';
import { onAccentInk, sheetInk } from '../providers/ProfilePageStyle';
import { isDarkColor } from '../../constants/providerThemes';
import { formatShortDayDate } from '../../utils/dateUtils';
import { useSystemBottomInset } from '../../utils/bottomSafeGap';
import { tr, useTranslation } from '../../i18n';

const DISPLAY = 'BakbakOne-Regular';
const BODY = 'Jura-VariableFont_wght';

export interface WaitlistJoinService {
  name: string;
  price: number;
  duration: string;
}

/** What the client picked: no dates = any day; [from] or [from, to] = between. */
export interface WaitlistJoinChoice {
  from: Date | null;
  to: Date | null;
  notes: string;
}

interface WaitlistJoinSheetProps {
  /** The service being waited for. null = closed. */
  service: WaitlistJoinService | null;
  providerName: string;
  /** The provider page's own colours, so the sheet sits in their look. */
  colours: { bg: string; surface: string; accent: string; fill: string };
  joining: boolean;
  error: string | null;
  onClose: () => void;
  onJoin: (choice: WaitlistJoinChoice) => void;
}

/**
 * Join a service's waitlist, drawn as the top half of the ticket the client
 * gets once they're in line (WaitlistTicket): the service, when suits them,
 * the 10-minute hold, an optional note, and Save my place.
 *
 * Dates are a stretch (From, and an optional To), not separate days: the
 * waitlist RPCs read preferred_dates as [first, last].
 */
export function WaitlistJoinSheet({
  service,
  providerName,
  colours,
  joining,
  error,
  onClose,
  onJoin,
}: WaitlistJoinSheetProps) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const bottomInset = useSystemBottomInset();
  const ink = useMemo(() => sheetInk(colours.bg), [colours.bg]);
  const onFill = onAccentInk(colours.fill).text;
  const [mode, setMode] = useState<'any' | 'range'>('any');
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [notes, setNotes] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);

  // A fresh sheet for every service it opens on.
  useEffect(() => {
    if (!service) return;
    setMode('any');
    setFrom(null);
    setTo(null);
    setPicking(null);
    setNotes('');
    setNoteOpen(false);
  }, [service]);

  const pickMode = (next: 'any' | 'range') => {
    Haptics.selectionAsync().catch(() => {});
    setMode(next);
    if (next === 'any') setPicking(null);
  };

  const setDay = (which: 'from' | 'to', date: Date) => {
    if (which === 'from') {
      setFrom(date);
      if (to && to < date) setTo(null);
    } else setTo(date);
  };

  const openPicker = (which: 'from' | 'to') => {
    Haptics.selectionAsync().catch(() => {});
    Keyboard.dismiss();
    if (Platform.OS === 'android') {
      const { DateTimePickerAndroid } = require('@react-native-community/datetimepicker'); // eslint-disable-line @typescript-eslint/no-require-imports -- Android-only module
      DateTimePickerAndroid.open({
        value: (which === 'from' ? from : to) ?? from ?? new Date(),
        mode: 'date',
        minimumDate: which === 'to' ? (from ?? new Date()) : new Date(),
        onChange: (_: unknown, date?: Date) => {
          if (date) setDay(which, date);
        },
      });
      return;
    }
    setPicking((current) => (current === which ? null : which));
  };

  const needsFirstDay = mode === 'range' && !from;
  const canJoin = !joining && !needsFirstDay;
  const join = () => {
    if (!canJoin) return;
    Keyboard.dismiss();
    onJoin({ from: mode === 'range' ? from : null, to: mode === 'range' ? to : null, notes });
  };

  const chip = (selected: boolean) => [
    styles.chip,
    selected
      ? { backgroundColor: colours.fill, borderColor: colours.fill }
      : { backgroundColor: colours.surface, borderColor: ink.border },
  ];

  return (
    <Modal
      visible={!!service}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardDismissView style={styles.overlay}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel={tr('common.close')}
        />
        {service && (
          <View
            style={[
              styles.ticket,
              { backgroundColor: colours.bg, borderColor: ink.border, marginBottom: 14 + bottomInset },
            ]}
          >
            <View style={styles.top}>
              <View style={[styles.grab, { backgroundColor: ink.border }]} />
              <View style={styles.headRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kicker, { color: colours.accent }]} numberOfLines={1}>
                    {tr('discover.waitlistJoin.kicker', { provider: providerName.toUpperCase() })}
                  </Text>
                  <Text style={[styles.title, { color: ink.text }]} numberOfLines={2}>
                    {service.name}
                  </Text>
                  <Text style={[styles.meta, { color: ink.sub }]} numberOfLines={1}>
                    {`£${service.price} · ${service.duration}`}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.close}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  accessibilityLabel={tr('common.close')}
                >
                  <Ionicons name="close" size={20} color={ink.sub} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.lead, { color: ink.text }]}>{tr('discover.waitlistJoin.lead')}</Text>
            </View>

            {/* The ticket's tear line: a notch each side and a dashed rule. */}
            <View style={styles.tear} pointerEvents="none">
              <View style={[styles.notch, styles.notchLeft, { borderColor: ink.border }]} />
              <View style={[styles.dash, { borderColor: ink.separator }]} />
              <View style={[styles.notch, styles.notchRight, { borderColor: ink.border }]} />
            </View>

            <View style={styles.stub}>
              <Text style={[styles.question, { color: ink.text }]}>{tr('discover.waitlistJoin.whenSuits')}</Text>
              <View style={styles.chipRow}>
                {(['any', 'range'] as const).map((value) => (
                  <TouchableOpacity
                    key={value}
                    style={chip(mode === value)}
                    onPress={() => pickMode(value)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected: mode === value }}
                  >
                    <Text style={[styles.chipText, { color: mode === value ? onFill : ink.text }]}>
                      {value === 'any' ? tr('discover.waitlistJoin.anyDay') : tr('discover.waitlistJoin.betweenDates')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {mode === 'range' && (
                <View style={[styles.dateBlock, { backgroundColor: colours.surface, borderColor: ink.border }]}>
                  {(['from', 'to'] as const).map((which) => {
                    const value = which === 'from' ? from : to;
                    return (
                      <TouchableOpacity
                        key={which}
                        style={[styles.dateRow, which === 'from' && { borderBottomWidth: 1, borderBottomColor: ink.separator }]}
                        onPress={() => openPicker(which)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.dateLabel, { color: ink.sub }]}>
                          {which === 'from' ? tr('discover.waitlistJoin.from') : tr('discover.waitlistJoin.to')}
                        </Text>
                        <Text style={[styles.dateValue, { color: value ? ink.text : ink.sub }]}>
                          {value
                            ? formatShortDayDate(value)
                            : which === 'from'
                              ? tr('discover.waitlistJoin.pickDate')
                              : tr('discover.waitlistJoin.noEndDate')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              {Platform.OS === 'ios' && mode === 'range' && picking && (
                <View>
                  <TouchableOpacity
                    style={styles.pickerDone}
                    onPress={() => setPicking(null)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.pickerDoneText, { color: colours.accent }]}>{tr('common.done')}</Text>
                  </TouchableOpacity>
                  <DateTimePicker
                    value={
                      (picking === 'from' ? from : to) ??
                      (picking === 'to' && from ? new Date(from.getTime() + 7 * 86_400_000) : new Date())
                    }
                    mode="date"
                    display="spinner"
                    minimumDate={picking === 'to' ? (from ?? new Date()) : new Date()}
                    onChange={(_, date) => {
                      if (date) setDay(picking, date);
                    }}
                    themeVariant={isDarkColor(colours.bg) ? 'dark' : 'light'}
                  />
                </View>
              )}

              <View style={styles.rules}>
                <View style={styles.rule}>
                  <Ionicons name="notifications-outline" size={17} color={colours.accent} style={styles.ruleIcon} />
                  <Text style={[styles.ruleText, { color: ink.sub }]}>{tr('discover.waitlistJoin.ruleTell')}</Text>
                </View>
                <View style={styles.rule}>
                  <Ionicons name="time-outline" size={17} color={colours.accent} style={styles.ruleIcon} />
                  <Text style={[styles.ruleText, { color: ink.sub }]}>
                    {tr('discover.waitlistJoin.ruleHold', { minutes: WAITLIST_HOLD_MINUTES })}
                  </Text>
                </View>
              </View>

              {noteOpen ? (
                <TextInput
                  style={[styles.note, { color: ink.text, backgroundColor: colours.surface, borderColor: ink.border }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder={tr('discover.waitlistJoin.notePlaceholder')}
                  placeholderTextColor={ink.sub}
                  accessibilityLabel={tr('discover.waitlistJoin.addNote', { provider: providerName })}
                  multiline
                  maxLength={280}
                  autoFocus
                  returnKeyType="done"
                  submitBehavior="blurAndSubmit"
                  onSubmitEditing={Keyboard.dismiss}
                />
              ) : (
                <TouchableOpacity
                  onPress={() => setNoteOpen(true)}
                  style={styles.noteLink}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                >
                  <Text style={[styles.noteLinkText, { color: colours.accent }]} numberOfLines={1}>
                    {`+ ${tr('discover.waitlistJoin.addNote', { provider: providerName })}`}
                  </Text>
                </TouchableOpacity>
              )}

              {error ? (
                <Text style={[styles.message, { color: '#FF3B30' }]}>{error}</Text>
              ) : needsFirstDay ? (
                <Text style={[styles.message, { color: ink.sub }]}>{tr('discover.waitlistJoin.pickFirstDay')}</Text>
              ) : null}

              <TouchableOpacity
                style={[styles.join, { backgroundColor: colours.fill, opacity: canJoin ? 1 : 0.5 }]}
                onPress={join}
                disabled={!canJoin}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                {joining ? (
                  <ActivityIndicator color={onFill} size="small" />
                ) : (
                  <Text style={[styles.joinText, { color: onFill }]}>{tr('discover.waitlistJoin.save')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </KeyboardDismissView>
    </Modal>
  );
}

const NOTCH = 22;

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 14 },
  ticket: { ...readableSheet, borderRadius: 26, borderWidth: 1, overflow: 'hidden' },
  top: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 18 },
  grab: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, marginBottom: 16 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  kicker: { fontFamily: DISPLAY, fontSize: 11, letterSpacing: 1.6 },
  title: { fontFamily: DISPLAY, fontSize: 24, lineHeight: 28, marginTop: 6 },
  meta: { fontFamily: BODY, fontWeight: '700', fontSize: 14, marginTop: 4 },
  close: { width: 44, height: 44, marginTop: -8, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  lead: { fontFamily: BODY, fontWeight: '700', fontSize: 14, lineHeight: 20, marginTop: 14 },
  tear: { height: NOTCH, justifyContent: 'center' },
  dash: { marginHorizontal: 20, borderTopWidth: 2, borderStyle: 'dashed' },
  notch: {
    position: 'absolute',
    top: 0,
    width: NOTCH,
    height: NOTCH,
    borderRadius: NOTCH / 2,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  notchLeft: { left: -NOTCH / 2 },
  notchRight: { right: -NOTCH / 2 },
  stub: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 22 },
  question: { fontFamily: DISPLAY, fontSize: 13, marginBottom: 10 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: BODY, fontWeight: '700', fontSize: 14 },
  dateBlock: { marginTop: 10, borderRadius: 14, borderWidth: 1 },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, minHeight: 48 },
  dateLabel: { fontFamily: BODY, fontWeight: '700', fontSize: 13 },
  dateValue: { fontFamily: BODY, fontWeight: '700', fontSize: 14 },
  pickerDone: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  pickerDoneText: { fontFamily: DISPLAY, fontSize: 13 },
  rules: { gap: 10, marginTop: 18 },
  rule: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  ruleIcon: { marginTop: 1 },
  ruleText: { flex: 1, fontFamily: BODY, fontWeight: '700', fontSize: 13, lineHeight: 18 },
  noteLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 4 },
  noteLinkText: { fontFamily: BODY, fontWeight: '700', fontSize: 13 },
  note: {
    marginTop: 14,
    minHeight: 64,
    maxHeight: 110,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: BODY,
    fontWeight: '700',
    fontSize: 14,
    textAlignVertical: 'top',
  },
  message: { fontFamily: BODY, fontWeight: '700', fontSize: 12, marginTop: 10 },
  join: { marginTop: 14, minHeight: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  joinText: { fontFamily: DISPLAY, fontSize: 16 },
});
