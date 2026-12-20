// "If they answer…": under a before-booking question, what each answer leads
// to. The provider picks, per answer: that's fine, can't go ahead (with an
// optional reason the client sees), or ask another question, which can carry
// rules of its own two deep (answerRules.ts MAX_FOLLOW_UP_DEPTH).

import React, { useCallback } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { AnswerRule, IntakeFormQuestion } from '../../services/databaseService';
import { tr, useTranslation } from '../../i18n';
import { MAX_FOLLOW_UP_DEPTH, ruleAnswers } from './answerRules';

export interface RulesEditorColours {
  text: string;
  sub: string;
  accent: string;
  border: string;
  bg: string;
  card: string;
  surface: string;
}

type Then = 'fine' | 'stop' | 'ask';

function thenLabel(then: Then): string {
  if (then === 'stop') return tr('providerBookings.forms.rules.stop');
  if (then === 'ask') return tr('providerBookings.forms.rules.ask');
  return tr('providerBookings.forms.rules.fine');
}

const FOLLOW_UP_TYPES: IntakeFormQuestion['type'][] = ['yesno', 'choice', 'text'];

function makeId(): string {
  return Math.random().toString(36).slice(2, 9);
}

function newFollowUp(): IntakeFormQuestion {
  return { id: makeId(), type: 'yesno', label: '', required: true };
}

function typeLabel(type: IntakeFormQuestion['type']): string {
  if (type === 'yesno') return tr('providerBookings.forms.qType.yesNo');
  if (type === 'choice') return tr('providerBookings.forms.qType.choice');
  return tr('providerBookings.forms.qType.text');
}

export function AnswerRulesEditor({ question, depth = 0, P, onChange }: {
  question: IntakeFormQuestion;
  depth?: number;
  P: RulesEditorColours;
  onChange: (next: IntakeFormQuestion) => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const answers = ruleAnswers(question);

  const setRule = useCallback((answer: string, rule: AnswerRule | null) => {
    const rules = { ...(question.rules ?? {}) };
    if (rule) rules[answer] = rule;
    else delete rules[answer];
    const { rules: _old, ...rest } = question;
    onChange(Object.keys(rules).length > 0 ? { ...rest, rules } : rest);
  }, [question, onChange]);

  if (answers.length === 0) return null;
  const canAsk = depth < MAX_FOLLOW_UP_DEPTH;

  return (
    <View style={[styles.wrap, { borderColor: P.border, backgroundColor: depth === 0 ? P.surface : P.bg }]}>
      <Text style={[styles.heading, { color: P.sub }]}>{tr('providerBookings.forms.rules.title')}</Text>
      {answers.map(answer => {
        const rule = question.rules?.[answer] ?? null;
        const then: Then = rule?.then ?? 'fine';
        const pick = (next: Then) => {
          if (next === then) return;
          Haptics.selectionAsync().catch(() => {});
          if (next === 'fine') setRule(answer, null);
          else if (next === 'stop') setRule(answer, { then: 'stop' });
          else setRule(answer, { then: 'ask', followUp: newFollowUp() });
        };
        const choices: Then[] = canAsk ? ['fine', 'stop', 'ask'] : ['fine', 'stop'];
        return (
          <View key={answer} style={styles.answerBlock}>
            <Text style={[styles.answer, { color: P.text }]}>“{answer}”</Text>
            <View style={styles.chips}>
              {choices.map(c => {
                const on = c === then;
                return (
                  <TouchableOpacity
                    key={c}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[styles.chip, { borderColor: on ? P.accent : P.border, backgroundColor: on ? P.accent + '18' : P.card }]}
                    onPress={() => pick(c)}
                    activeOpacity={0.7}
                  >
                    {on && <Ionicons name="checkmark" size={12} color={P.accent} />}
                    <Text style={[styles.chipText, { color: on ? P.accent : P.sub }]}>{thenLabel(c)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {rule?.then === 'stop' && (
              <TextInput
                style={[styles.input, { color: P.text, borderColor: P.border, backgroundColor: P.card }]}
                value={rule.reason ?? ''}
                onChangeText={reason => setRule(answer, reason ? { then: 'stop', reason } : { then: 'stop' })}
                placeholder={tr('providerBookings.forms.rules.reasonPlaceholder')}
                placeholderTextColor={P.sub}
                maxLength={300}
                multiline
              />
            )}

            {rule?.then === 'ask' && (
              <FollowUpEditor
                question={rule.followUp}
                depth={depth + 1}
                P={P}
                onChange={followUp => setRule(answer, { then: 'ask', followUp })}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

function FollowUpEditor({ question, depth, P, onChange }: {
  question: IntakeFormQuestion;
  depth: number;
  P: RulesEditorColours;
  onChange: (next: IntakeFormQuestion) => void;
}) {
  const options = question.options ?? [];
  const setType = (type: IntakeFormQuestion['type']) => {
    if (type === question.type) return;
    Haptics.selectionAsync().catch(() => {});
    // Rules belong to the old answers; a new type starts without them.
    const { rules: _rules, options: _options, ...rest } = question;
    onChange({ ...rest, type, ...(type === 'choice' ? { options: ['', ''] } : {}) });
  };
  const setOption = (i: number, value: string) => {
    const next = [...options];
    next[i] = value;
    onChange({ ...question, options: next });
  };
  const removeOption = (i: number) => {
    const next = [...options];
    next.splice(i, 1);
    onChange({ ...question, options: next });
  };

  return (
    <View style={[styles.followUp, { borderLeftColor: P.accent + '55' }]}>
      <TextInput
        style={[styles.input, { color: P.text, borderColor: P.border, backgroundColor: P.card }]}
        value={question.label}
        onChangeText={label => onChange({ ...question, label })}
        placeholder={tr('providerBookings.forms.rules.followUpPlaceholder')}
        placeholderTextColor={P.sub}
        multiline
      />
      <View style={styles.chips}>
        {FOLLOW_UP_TYPES.map(type => {
          const on = type === question.type;
          return (
            <TouchableOpacity
              key={type}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[styles.chip, { borderColor: on ? P.accent : P.border, backgroundColor: on ? P.accent + '18' : P.card }]}
              onPress={() => setType(type)}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, { color: on ? P.accent : P.sub }]}>{typeLabel(type)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {question.type === 'choice' && (
        <View style={{ gap: 6, marginTop: 6 }}>
          {options.map((opt, i) => (
            <View key={i} style={styles.optionRow}>
              <TextInput
                style={[styles.input, styles.optionInput, { color: P.text, borderColor: P.border, backgroundColor: P.card }]}
                value={opt}
                onChangeText={v => setOption(i, v)}
                placeholder={tr('providerBookings.forms.optionN', { n: i + 1 })}
                placeholderTextColor={P.sub}
              />
              {options.length > 2 && (
                <TouchableOpacity onPress={() => removeOption(i)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close" size={14} color={P.sub} />
                </TouchableOpacity>
              )}
            </View>
          ))}
          <TouchableOpacity onPress={() => onChange({ ...question, options: [...options, ''] })} activeOpacity={0.7}>
            <Text style={[styles.addOption, { color: P.accent }]}>{tr('providerBookings.forms.addOption')}</Text>
          </TouchableOpacity>
        </View>
      )}
      <AnswerRulesEditor question={question} depth={depth} P={P} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10, gap: 12 },
  heading: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  answerBlock: { gap: 8 },
  answer: { fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  followUp: { borderLeftWidth: 2, paddingLeft: 10, gap: 8 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionInput: { flex: 1 },
  addOption: { fontSize: 13, fontWeight: '600', paddingVertical: 4 },
});
