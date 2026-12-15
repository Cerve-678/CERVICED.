import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../contexts/ThemeContext';
import { useSystemBottomInset } from '../../utils/bottomSafeGap';
import { readableSheet } from '../../constants/readableWidth';
import { tr, useTranslation } from '../../i18n';

/** What the sheet is asking about. `nonce` changes for every new report, so
 *  a note typed for one report is never still there for the next. */
export interface ReportSheetTarget {
  title: string;
  message: string;
  nonce: number;
}

/** Long enough for what happened, short of the ticket's own limit. */
export const REPORT_NOTE_MAX_LENGTH = 1000;

/**
 * Report a person or a message in a chat, with room to say what happened.
 * The note is optional, so Report works with the box left empty. It looks
 * like the app's confirm sheet (AppDialog), with a text box added.
 */
export function ReportSheet({
  target,
  visible,
  onCancel,
  onSend,
}: {
  target: ReportSheetTarget | null;
  visible: boolean;
  onCancel: () => void;
  onSend: (note: string) => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  return (
    <Modal
      visible={visible && !!target}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={st.fill}>
        <TouchableOpacity
          style={st.backdrop}
          activeOpacity={1}
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel={tr('common.cancel')}
        />
        {target && <ReportSheetBody key={target.nonce} target={target} onCancel={onCancel} onSend={onSend} />}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ReportSheetBody({
  target,
  onCancel,
  onSend,
}: {
  target: ReportSheetTarget;
  onCancel: () => void;
  onSend: (note: string) => void;
}) {
  const { palette: P, isDarkMode } = useTheme();
  const bottomInset = useSystemBottomInset();
  const [note, setNote] = useState('');

  return (
    <View style={[st.sheet, readableSheet]}>
      <BlurView intensity={70} tint={isDarkMode ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[st.content, { paddingBottom: bottomInset + 20, backgroundColor: P.card }]}>
        <View style={[st.handle, { backgroundColor: P.border }]} />
        <Text style={[st.title, { color: P.text }]}>{target.title}</Text>
        <Text style={[st.message, { color: P.secondaryText }]}>{target.message}</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={tr('shared.chatReport.notePlaceholder')}
          placeholderTextColor={P.sub}
          accessibilityLabel={tr('shared.chatReport.notePlaceholder')}
          multiline
          maxLength={REPORT_NOTE_MAX_LENGTH}
          textAlignVertical="top"
          style={[st.input, { color: P.text, borderColor: P.border, backgroundColor: P.surface }]}
        />
        <View style={st.btnRow}>
          <TouchableOpacity
            style={[st.btn, st.btnCancel, { borderColor: P.border }]}
            onPress={onCancel}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <Text style={[st.btnText, st.btnTextCancel, { color: P.secondaryText }]}>{tr('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[st.btn, st.btnDestructive]}
            onPress={() => onSend(note)}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <Text style={[st.btnText, st.btnTextDestructive]}>{tr('shared.newc.report')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// Sizes and colours follow AppDialog's confirm sheet, so the two read as one.
const st = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  content: { paddingHorizontal: 20, paddingTop: 12 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 17, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  message: { fontSize: 14, textAlign: 'center', marginBottom: 16, lineHeight: 20 },
  input: {
    minHeight: 96,
    maxHeight: 160,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 16,
  },
  btnRow: { gap: 10 },
  btn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnCancel: { backgroundColor: 'rgba(126,102,103,0.08)', borderWidth: StyleSheet.hairlineWidth },
  btnDestructive: { backgroundColor: 'rgba(224,96,112,0.18)', borderWidth: 0.5, borderColor: '#E0607050' },
  btnText: { fontSize: 15, fontWeight: '700' },
  btnTextCancel: { fontWeight: '600' },
  btnTextDestructive: { color: '#E06070' },
});
