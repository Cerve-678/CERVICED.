/**
 * The provider's forms on the website's booking page, for clients without the
 * app: the same questions, signature and tick as the app's form screen
 * (FormFields), sent through manage-booking as the client. One form at a time;
 * the next shows once the page has read the booking again. Answers are never
 * shown back here, because the link can be forwarded.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { formAnswerProblem } from '../features/intake-forms/formAnswers';
import { FormConsent, FormQuestion, FormSignature } from '../features/intake-forms/FormFields';
import type { FormColours } from '../features/intake-forms/FormFields';
import { dueByLabel } from '../features/intake-forms/formDeadline';
import { tr } from '../i18n/translate';
import { ManageBookingError, sendManagedBookingForm } from '../services/databaseService';
import type { ManagedForm } from '../services/databaseService';
import { logger } from '../utils/logger';
import type { SiteColours } from './siteTheme';

type Props = {
  bookingId: string;
  linkKey: string | null;
  providerName: string;
  forms: ManagedForm[];
  colours: SiteColours;
  /** Opened from the form email: start on the form, not on a button to it. */
  startOpen: boolean;
  /** After a form is sent: what to tell the client, then the page reads the booking again. */
  onSent: (message: string) => void;
};

export function ManageBookingForms({ forms, startOpen, ...rest }: Props) {
  const [open, setOpen] = useState(startOpen);
  const { colours, providerName } = rest;
  const form = forms[0];
  if (!form) return null;

  if (!open) {
    const many = forms.length > 1;
    return (
      <View style={[styles.card, { backgroundColor: colours.card, borderColor: colours.border }]}>
        <Text style={[styles.small, { color: colours.text }]}>
          {providerName} requires {many ? `${forms.length} forms` : 'a form'} to be filled in before your appointment.
        </Text>
        <TouchableOpacity
          onPress={() => setOpen(true)}
          style={[styles.primary, { backgroundColor: colours.button }]}
          accessibilityRole="button"
          activeOpacity={0.7}
        >
          <Text style={[styles.primaryText, { color: colours.onButton }]}>Fill in your form{many ? 's' : ''}</Text>
        </TouchableOpacity>
      </View>
    );
  }
  // Keyed by the form, so the next one starts empty.
  return <FormToFill key={form.id} form={form} {...rest} />;
}

function FormToFill({ bookingId, linkKey, providerName, form, colours, onSent }: Omit<Props, 'forms' | 'startOpen'> & { form: ManagedForm }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [signature, setSignature] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dueBy = dueByLabel(form.dueAt);

  const P = useMemo<FormColours>(() => ({
    card: colours.card, surface: colours.card, bg: colours.bg, border: colours.border,
    text: colours.text, sub: colours.sub,
    accent: colours.button, accentText: colours.text, onAccent: colours.onButton,
  }), [colours]);

  const send = useCallback(async () => {
    const problem = formAnswerProblem(form, answers, signature, consent);
    if (problem) {
      setError(
        problem.kind === 'question' ? tr('clientBooking.intake.pleaseAnswer', { question: problem.label })
          : problem.kind === 'signature' ? 'Please type your full name to sign this form.'
            : tr('clientBooking.intake.consentNeeded'),
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendManagedBookingForm(bookingId, linkKey, {
        formId: form.id, answers, signature: signature.trim() || undefined, consent,
      });
      onSent(`Sent. ${providerName} has your answers.`);
    } catch (err) {
      if (err instanceof ManageBookingError && err.problem === 'cannot_send_form' && err.message !== 'cannot_send_form') {
        // The form function's own reasons, written for clients.
        setError(err.message);
      } else {
        if (!(err instanceof ManageBookingError)) logger.error('[ManageBookingForms] sending the form failed:', err);
        setError('We couldn’t send your answers. Please try again.');
      }
      setBusy(false);
    }
  }, [form, answers, signature, consent, bookingId, linkKey, providerName, onSent]);

  return (
    <View style={styles.form}>
      <View style={styles.intro}>
        <Text style={[styles.title, { color: colours.text }]} accessibilityRole="header">{form.title}</Text>
        {dueBy ? <Text style={[styles.small, { color: colours.text }]}>Please fill it in by {dueBy}.</Text> : null}
      </View>
      {form.questions.map((question, index) => (
        <FormQuestion
          key={question.id}
          question={question}
          index={index}
          value={answers[question.id] ?? ''}
          onChange={value => { setError(null); setAnswers(prev => ({ ...prev, [question.id]: value })); }}
          P={P}
        />
      ))}
      {form.requiresSignature ? (
        <FormSignature number={form.questions.length + 1} value={signature} onChange={value => { setError(null); setSignature(value); }} P={P} />
      ) : null}
      <FormConsent providerName={providerName} value={consent} onChange={value => { setError(null); setConsent(value); }} P={P} />
      {error ? <Text style={[styles.error, { color: colours.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null}
      <TouchableOpacity
        onPress={() => void send()}
        disabled={busy}
        style={[styles.primary, { backgroundColor: colours.button }]}
        accessibilityRole="button"
        activeOpacity={0.7}
      >
        {busy ? <ActivityIndicator color={colours.onButton} /> : (
          <Text style={[styles.primaryText, { color: colours.onButton }]}>Send my answers</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 18, gap: 10 },
  form: { paddingBottom: 12 },
  intro: { gap: 4, paddingTop: 8, paddingBottom: 14 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 18 },
  small: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, lineHeight: 21 },
  error: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, paddingTop: 8 },
  primary: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: 10 },
  primaryText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
});
