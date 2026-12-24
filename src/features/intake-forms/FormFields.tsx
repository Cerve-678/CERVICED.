/**
 * The parts of a provider's form a client fills in: each question, the typed
 * signature, and the tick that lets the provider use the answers. Shared by the
 * app's form screen (ClientIntakeFormScreen) and the website's booking page
 * (ManageBookingForms), which each bring their own colours.
 */
import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { tr, useTranslation } from '../../i18n';
import type { IntakeFormQuestion } from '../../services/databaseService';
import { isStatement } from './statementOpenings';

export type FormColours = Record<'card' | 'surface' | 'bg' | 'border' | 'text' | 'sub' | 'accent' | 'accentText' | 'onAccent', string>;

export function FormQuestion({
  question, index, value, onChange, P, readOnly = false,
}: {
  question: IntakeFormQuestion;
  index:    number;
  value:    string;
  onChange: (v: string) => void;
  P:        FormColours;
  readOnly?: boolean;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();

  // A statement they tick to agree to ("I agree that …").
  if (isStatement(question)) {
    const ticked = value === 'Acknowledged';
    return (
      <TouchableOpacity
        style={[styles.qCard, styles.statementRow, { backgroundColor: P.card, borderColor: ticked ? P.accent : P.border }]}
        onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(ticked ? '' : 'Acknowledged'); }}
        activeOpacity={0.7}
        disabled={readOnly}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: ticked, disabled: readOnly }}
      >
        <View style={[styles.tickBox, { borderColor: ticked ? P.accent : P.sub, backgroundColor: ticked ? P.accent : 'transparent' }]}>
          {ticked && <Ionicons name="checkmark" size={15} color={P.onAccent} />}
        </View>
        <Text style={[styles.qLabel, { color: P.text }]}>
          {question.label.trim()}
          {question.required && <Text style={{ color: '#FF3B30' }}> *</Text>}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.qCard, { backgroundColor: P.card, borderColor: P.border }]}>
      <View style={styles.qLabelRow}>
        <Text style={[styles.qNumber, { color: P.sub }]}>{index + 1}.</Text>
        <Text style={[styles.qLabel, { color: P.text }]}>
          {question.label}
          {question.required && <Text style={{ color: '#FF3B30' }}> *</Text>}
        </Text>
      </View>

      {question.type === 'text' && (
        <TextInput
          style={[styles.textAnswer, { color: P.text, backgroundColor: P.bg, borderColor: P.border }]}
          value={value}
          onChangeText={onChange}
          editable={!readOnly}
          placeholder={tr('clientBooking.intake.answerPlaceholder')}
          placeholderTextColor={P.sub}
          multiline
          textAlignVertical="top"
        />
      )}

      {question.type === 'yesno' && (
        <View style={styles.yesnoRow}>
          {(['Yes', 'No'] as const).map(opt => (
            <TouchableOpacity
              key={opt}
              style={[
                styles.yesnoBtn,
                {
                  backgroundColor: value === opt
                    ? (opt === 'Yes' ? '#34C759' : '#FF3B30') + '22'
                    : P.surface,
                  borderColor: value === opt
                    ? (opt === 'Yes' ? '#34C759' : '#FF3B30')
                    : P.border,
                },
              ]}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(opt); }}
              activeOpacity={0.7}
              disabled={readOnly}
            >
              <Text style={[
                styles.yesnoText,
                { color: value === opt ? (opt === 'Yes' ? '#34C759' : '#FF3B30') : P.sub },
              ]}>
                {opt}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {question.type === 'choice' && (
        <View style={styles.optionsList}>
          {(question.options ?? []).filter(o => o.trim()).map((opt, oi) => (
            <TouchableOpacity
              key={oi}
              style={[
                styles.choiceOption,
                {
                  backgroundColor: value === opt ? P.accent + '20' : P.surface,
                  borderColor:     value === opt ? P.accent : P.border,
                },
              ]}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(opt); }}
              activeOpacity={0.7}
              disabled={readOnly}
            >
              <View style={[
                styles.choiceRadio,
                { borderColor: value === opt ? P.accent : P.sub },
              ]}>
                {value === opt && <View style={[styles.choiceRadioFill, { backgroundColor: P.accent }]} />}
              </View>
              <Text style={[styles.choiceLabel, { color: value === opt ? P.accentText : P.text }]}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {question.type === 'policy' && (
        <>
          <View style={[styles.policyBody, { backgroundColor: P.bg, borderColor: P.border }]}>
            <Text style={{ color: P.text, fontSize: 13, lineHeight: 20 }}>{question.body || 'No policy text provided.'}</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.yesnoBtn,
              {
                alignSelf: 'flex-start',
                paddingHorizontal: 16,
                backgroundColor: value === 'Acknowledged' ? '#34C75922' : P.surface,
                borderColor: value === 'Acknowledged' ? '#34C759' : P.border,
              },
            ]}
            onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(value === 'Acknowledged' ? '' : 'Acknowledged'); }}
            activeOpacity={0.7}
            disabled={readOnly}
          >
            <Text style={[styles.yesnoText, { color: value === 'Acknowledged' ? '#34C759' : P.sub }]}>
              {value === 'Acknowledged' ? '✓ Acknowledged' : 'I acknowledge this policy'}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

/** The client's full name, typed to sign the form. */
export function FormSignature({
  number, value, onChange, P, readOnly = false,
}: {
  number:   number;
  value:    string;
  onChange: (v: string) => void;
  P:        FormColours;
  readOnly?: boolean;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  return (
    <View style={[styles.qCard, { backgroundColor: P.card, borderColor: P.accent + '55' }]}>
      <View style={styles.qLabelRow}>
        <Text style={[styles.qNumber, { color: P.sub }]}>{number}.</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.qLabel, { color: P.text }]}>
            Full name as signature <Text style={{ color: '#FF3B30' }}>*</Text>
          </Text>
          <Text style={[{ fontSize: 12, color: P.sub, marginTop: 2 }]}>
            By typing your name you confirm you have read and understood this form
          </Text>
        </View>
      </View>
      <TextInput
        style={[styles.textAnswer, { color: P.text, backgroundColor: P.bg, borderColor: value.trim() ? P.accent : P.border, minHeight: 48 }]}
        value={value}
        onChangeText={onChange}
        editable={!readOnly}
        placeholder={tr('clientBooking.intake.signaturePlaceholder')}
        placeholderTextColor={P.sub}
        autoCapitalize="words"
      />
    </View>
  );
}

/** The tick under the questions. Nothing is sent without it. `label`
 *  replaces the after-booking wording (the before-you-book questions say
 *  more, as they're asked before the client has booked). */
export function FormConsent({
  providerName, value, onChange, P, label,
}: {
  providerName: string | null;
  label?:   string;
  value:    boolean;
  onChange: (v: boolean) => void;
  P:        FormColours;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  return (
    <TouchableOpacity
      style={styles.consentRow}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(!value); }}
      activeOpacity={0.7}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
    >
      <View style={[styles.consentBox, { borderColor: value ? P.accent : P.sub, backgroundColor: value ? P.accent : 'transparent' }]}>
        {value && <Ionicons name="checkmark" size={15} color={P.onAccent} />}
      </View>
      <Text style={[styles.consentText, { color: P.text }]}>
        {label ?? tr('clientBooking.intake.consent', { provider: providerName ?? 'my provider' })}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  qCard: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 14 },
  qLabelRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  qNumber:   { fontSize: 15, fontWeight: '700', minWidth: 22 },
  qLabel:    { fontSize: 15, fontWeight: '500', flex: 1, lineHeight: 22 },

  textAnswer: {
    borderWidth: 1, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 15, minHeight: 80,
  },

  yesnoRow: { flexDirection: 'row', gap: 12 },
  yesnoBtn: {
    flex: 1, borderWidth: 1.5, borderRadius: 10,
    paddingVertical: 13, alignItems: 'center',
  },
  yesnoText: { fontSize: 15, fontWeight: '700' },

  statementRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  tickBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  policyBody: {
    borderWidth: 1, borderRadius: 10,
    padding: 12, marginBottom: 12,
  },

  optionsList: { gap: 8 },
  choiceOption: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
  },
  choiceRadio: {
    width: 18, height: 18, borderRadius: 9, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  choiceRadioFill: { width: 8, height: 8, borderRadius: 4 },
  choiceLabel: { fontSize: 15, flex: 1 },

  consentRow: { flexDirection: 'row', gap: 12, paddingVertical: 6, paddingHorizontal: 2 },
  consentBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  consentText: { fontSize: 14, lineHeight: 20, flex: 1 },
});
