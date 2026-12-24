// The booking sheet's first step when a provider asks questions before
// booking: their questions (follow-ups opening under the answer that asks
// for them), the consent tick, and, the moment an answer means the treatment
// can't go ahead, a card saying so in place of the tick.

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tr, useTranslation } from '../../i18n';
import { openLegalPage } from '../../utils/legalPage';
import { FormConsent, FormQuestion, type FormColours } from './FormFields';
import { firstStop, shownQuestions, type BeforeBookingAnswers, type BeforeBookingForm } from './answerRules';

export function BeforeBookingQuestions({
  forms, answers, onAnswer, consent, onConsent, providerName, P,
}: {
  forms: readonly BeforeBookingForm[];
  answers: BeforeBookingAnswers;
  onAnswer: (formId: string, questionId: string, value: string) => void;
  consent: boolean;
  onConsent: (v: boolean) => void;
  providerName: string;
  P: FormColours;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const stop = forms.map(f => firstStop(f.questions, answers[f.id] ?? {})).find(Boolean) ?? null;
  let number = 0;

  return (
    <View>
      <Text style={[styles.intro, { color: P.sub }]}>
        {tr('clientBooking.askFirst.intro', { provider: providerName })}
      </Text>

      {forms.map(form => (
        <View key={form.id}>
          {forms.length > 1 && <Text style={[styles.formTitle, { color: P.text }]}>{form.title}</Text>}
          {shownQuestions(form.questions, answers[form.id] ?? {}).map(({ question, depth }) => (
            <View key={question.id} style={depth > 0 ? [styles.followUp, { borderLeftColor: P.accent + '55' }] : undefined}>
              <FormQuestion
                question={question}
                index={number++}
                value={answers[form.id]?.[question.id] ?? ''}
                onChange={v => onAnswer(form.id, question.id, v)}
                P={P}
              />
            </View>
          ))}
        </View>
      ))}

      {stop ? (
        // Red, like a flagged service in the cart (owner, 2026-12-24): a
        // tint over the sheet so the text keeps its own colour in both modes.
        <View style={[styles.stopCard, { backgroundColor: STOP_RED + '1F', borderColor: STOP_RED }]} accessibilityLiveRegion="polite">
          <View style={styles.stopTitleRow}>
            <Ionicons name="hand-left-outline" size={18} color={STOP_RED} />
            <Text style={[styles.stopTitle, { color: P.text }]}>{tr('clientBooking.askFirst.stopTitle', { question: stop.label })}</Text>
          </View>
          {/* The provider's own reason, word for word; CERVICED's line only
              when they left it empty (owner, 2026-12-20). */}
          {stop.reason ? (
            <Text style={[styles.stopReason, { color: P.text }]}>
              {tr('clientBooking.askFirst.stopReason', { provider: providerName, reason: stop.reason })}
            </Text>
          ) : (
            <Text style={[styles.stopBody, { color: P.text }]}>{tr('clientBooking.askFirst.stopBody', { provider: providerName })}</Text>
          )}
          <Text style={[styles.stopBody, { color: P.sub }]}>{tr('clientBooking.askFirst.stopChange')}</Text>
        </View>
      ) : (
        <>
          <FormConsent
            providerName={providerName}
            label={tr('clientBooking.askFirst.consent', { provider: providerName })}
            value={consent}
            onChange={onConsent}
            P={P}
          />
          <TouchableOpacity
            onPress={() => openLegalPage('privacy')}
            activeOpacity={0.7}
            accessibilityRole="link"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.privacyLink}
          >
            <Text style={[styles.privacyText, { color: P.sub }]}>{tr('clientBooking.askFirst.privacy')}</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

/** The cart's own red for a service with a problem. */
const STOP_RED = '#F44336';

const styles = StyleSheet.create({
  intro: { fontSize: 14, lineHeight: 20, marginBottom: 14 },
  formTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  followUp: { borderLeftWidth: 2, paddingLeft: 10, marginLeft: 6 },
  stopCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8, marginTop: 4 },
  stopTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stopTitle: { flex: 1, fontSize: 16, lineHeight: 21, fontWeight: '700' },
  stopBody: { fontSize: 14, lineHeight: 20 },
  stopReason: { fontSize: 14, lineHeight: 20, fontStyle: 'italic' },
  privacyLink: { alignSelf: 'flex-start', marginTop: 6 },
  privacyText: { fontSize: 13, textDecorationLine: 'underline' },
});
