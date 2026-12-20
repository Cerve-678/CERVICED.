import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from '../../components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { getIntakeFormById, submitIntakeFormAnswers, IntakeForm } from '../../services/databaseService';
import { HomeScreenProps } from '../../navigation/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHideTabBar } from '../../navigation/useHideTabBar';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import { ThemedBackground } from '../../components/ThemedBackground';
import { formAnswerProblem } from '../../features/intake-forms/formAnswers';
import { FormConsent, FormQuestion, FormSignature } from '../../features/intake-forms/FormFields';
import { dueByLabel } from '../../features/intake-forms/formDeadline';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';
import { shownQuestions } from '../../features/intake-forms/answerRules';

type Props = HomeScreenProps<'ClientIntakeForm'>;

export default function ClientIntakeFormScreen({ route, navigation }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { formId, serviceName } = route.params;
  const { palette: P } = useTheme();
  const insets = useSafeAreaInsets();
  // A form is a focused task: no bottom nav, whichever tab it was opened from.
  useHideTabBar();

  const [form, setForm]         = useState<IntakeForm | null>(null);
  const [answers, setAnswers]   = useState<Record<string, string>>({});
  const [signature, setSignature] = useState('');
  const [consent, setConsent]   = useState(false);
  const [loading, setLoading]   = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  // True once this form has ever been completed — loaded from the DB on
  // mount if it already was, or set the moment a fresh submit succeeds.
  // Drives the read-only "completed" view (answers still visible).
  const [submitted, setSubmitted]   = useState(false);
  // True only for the submit that *just* happened in this session — shows
  // the one-time "All done!" congratulations screen. Reopening an
  // already-completed form later hits `submitted` without this, so it goes
  // straight to the read-only answers view instead of the congrats screen.
  const [justSubmitted, setJustSubmitted] = useState(false);

  // The footer's bottom padding clears the home indicator when the keyboard is
  // closed, but that same clearance becomes a dead gap between the Submit
  // button and the keyboard once it's open.
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvt, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    getIntakeFormById(formId)
      .then(f => {
        if (cancelled) return;
        setForm(f);
        if (f?.status === 'completed' && f.answers) setAnswers(f.answers);
        if (f?.status === 'completed') setSubmitted(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [formId, retryNonce]);

  const setAnswer = useCallback((questionId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!form) return;

    const problem = formAnswerProblem(form, answers, signature, consent);
    if (problem?.kind === 'question') {
      Alert.alert(tr('clientBooking.intake.requiredTitle'), tr('clientBooking.intake.pleaseAnswer', { question: problem.label }));
      return;
    }
    if (problem?.kind === 'signature') {
      Alert.alert(tr('clientBooking.intake.signatureRequiredTitle'), 'Please type your full name to sign off on this form.');
      return;
    }
    if (problem?.kind === 'consent') {
      Alert.alert(tr('clientBooking.intake.requiredTitle'), tr('clientBooking.intake.consentNeeded'));
      return;
    }

    setSubmitting(true);
    try {
      await submitIntakeFormAnswers(formId, { answers, signature: signature.trim() || undefined, consent });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSubmitted(true);
      setJustSubmitted(true);
    } catch (err) {
      // The server's own refusals (already sent, booking cancelled) say why.
      Alert.alert(tr('common.error'), toUserMessageAllowingDbGuard(err, tr('clientBooking.intake.submitFailed'), 'ClientIntakeFormScreen'));
    } finally {
      setSubmitting(false);
    }
  }, [form, formId, answers, signature, consent]);

  if (loading) {
    return (
      <ThemedBackground style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={P.accent} size="large" />
      </ThemedBackground>
    );
  }

  if (!form) {
    return (
      <ThemedBackground style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: P.text, fontSize: 16 }}>
          {loadError ? tr('clientBooking.intake.loadFailed') : tr('clientBooking.intake.notFound')}
        </Text>
        {loadError && (
          <TouchableOpacity
            style={[styles.doneBtn, { backgroundColor: P.accent, marginTop: 16 }]}
            onPress={() => setRetryNonce(value => value + 1)}
          >
            <Text style={[styles.doneBtnText, { color: P.onAccent }]}>{tr('common.tryAgain')}</Text>
          </TouchableOpacity>
        )}
      </ThemedBackground>
    );
  }

  return (
    <ThemedBackground style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: 'transparent' }}>
        <View style={[styles.header, { borderBottomColor: P.border }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={[styles.iconBtn, { backgroundColor: P.surface }]}
          >
            <Ionicons name="chevron-back" size={18} color={P.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: P.text }]}>{tr('clientBooking.intake.headerTitle')}</Text>
          <View style={{ width: 36 }} />
        </View>
      </SafeAreaView>

      {justSubmitted ? (
        /* ── Just-submitted success state — shown once, right after the client taps Submit ── */
        <View style={styles.successState}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={[styles.successTitle, { color: P.text }]}>{tr('clientBooking.intake.doneTitle')}</Text>
          <Text style={[styles.successSub, { color: P.sub }]}>
            {tr('clientBooking.intake.doneBody')}
          </Text>
          <TouchableOpacity
            style={[styles.doneBtn, { backgroundColor: P.accent }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <Text style={[styles.doneBtnText, { color: P.onAccent }]}>{tr('clientBooking.intake.backToBooking')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <KeyboardDismissView style={{ flex: 1 }}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.content, { paddingBottom: submitted ? 24 + insets.bottom : 24 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Reopening an already-completed form — show it marked done with
                the answers the client picked, instead of asking them again. */}
            {submitted && (
              <View style={[styles.completedBanner, { backgroundColor: '#34C75920', borderColor: '#34C75955' }]}>
                <Ionicons name="checkmark-circle" size={18} color="#34C759" />
                <Text style={styles.completedBannerText}>{tr('clientBooking.intake.completedBanner')}</Text>
              </View>
            )}

            {/* Form intro — leads with WHICH service this form is for */}
            <View style={[styles.introCard, { backgroundColor: P.accent + '14', borderColor: P.accent + '35' }]}>
              {!!serviceName && (
                <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 1, color: P.accentText, marginBottom: 6 }}>
                  FOR: {serviceName.toUpperCase()}
                </Text>
              )}
              <Text style={[styles.introTitle, { color: P.text }]}>{form.title}</Text>
              <Text style={[styles.introSub, { color: P.sub }]}>
                {tr('clientBooking.intake.intro')}
              </Text>
              {!submitted && !!dueByLabel(form.dueAt) && (
                <Text style={[styles.introSub, { color: P.text, fontWeight: '700', marginTop: 6 }]}>
                  Please fill in by {dueByLabel(form.dueAt)}
                </Text>
              )}
            </View>

            {/* Questions */}
            {/* Answered before booking: a follow-up shows under the answer
                that asked it. A form still to fill in has no follow-ups. */}
            {shownQuestions(form.questions, answers).map(({ question: q }, idx) => (
              <FormQuestion
                key={q.id}
                question={q}
                index={idx}
                value={answers[q.id] ?? ''}
                onChange={v => setAnswer(q.id, v)}
                P={P}
                readOnly={submitted}
              />
            ))}

            {form.requiresSignature && (
              <FormSignature
                number={form.questions.length + 1}
                value={signature}
                onChange={setSignature}
                P={P}
                readOnly={submitted}
              />
            )}

            {!submitted && (
              <FormConsent providerName={form.providerName} value={consent} onChange={setConsent} P={P} />
            )}
          </ScrollView>

          {/* Submit button — hidden once completed, since there's nothing left to submit */}
          {!submitted && (
            <View style={[styles.footer, { backgroundColor: P.bg, borderTopColor: P.border, paddingBottom: keyboardVisible ? 12 : Math.max(insets.bottom, 12) }]}>
              <TouchableOpacity
                style={[styles.submitBtn, { backgroundColor: P.accent }]}
                onPress={handleSubmit}
                disabled={submitting}
                activeOpacity={0.8}
              >
                {submitting
                  ? <ActivityIndicator color={P.onAccent} size="small" />
                  : <Text style={[styles.submitBtnText, { color: P.onAccent }]}>{tr('clientBooking.intake.submit')}</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </KeyboardDismissView>
      )}
    </ThemedBackground>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:    { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  content: { paddingHorizontal: 16, paddingTop: 16 },

  completedBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
    marginBottom: 14,
  },
  completedBannerText: { color: '#34C759', fontSize: 13, fontWeight: '600', flex: 1 },

  introCard: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 20 },
  introTitle: { fontSize: 17, fontWeight: '700', marginBottom: 6 },
  introSub:   { fontSize: 14, lineHeight: 20 },

  successState: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 32,
  },
  successIcon:  { fontSize: 56, color: '#34C759', marginBottom: 16 },
  successTitle: { fontSize: 24, fontWeight: '700', marginBottom: 8 },
  successSub:   { fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  doneBtn: {
    borderRadius: 14, paddingHorizontal: 40, paddingVertical: 16,
  },
  doneBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  // Sits below the ScrollView rather than floating over it, so the last
  // question always scrolls fully clear of the Submit button.
  footer: {
    paddingHorizontal: 16, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  submitBtn:     { borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
