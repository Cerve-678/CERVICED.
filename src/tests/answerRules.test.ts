import {
  beforeBookingEntries,
  cartQuestionProblems,
  firstStop,
  followUpProblem,
  pregnancyFlagStillShown,
  formsStopOnPregnancy,
  formsForService,
  readBeforeBookingAnswers,
  ruleAnswers,
  shownQuestions,
  tidyRules,
} from '../features/intake-forms/answerRules';
import type { IntakeFormQuestion } from '../services/databaseService';
import { getPaymentRequestError } from '../utils/paymentRequestError';

const pregnant: IntakeFormQuestion = {
  id: 'q1',
  type: 'yesno',
  label: 'Are you pregnant?',
  required: true,
  rules: {
    Yes: {
      then: 'ask',
      followUp: {
        id: 'q1a',
        type: 'choice',
        label: 'How far along?',
        required: true,
        options: ['First 12 weeks', 'After 12 weeks'],
        rules: { 'First 12 weeks': { then: 'stop', reason: 'I wait until after the first trimester.' } },
      },
    },
  },
};
const allergies: IntakeFormQuestion = { id: 'q2', type: 'text', label: 'Any allergies?', required: false };

describe('before-you-book answer rules', () => {
  it('offers rules on yes/no and choice answers only', () => {
    expect(ruleAnswers({ type: 'yesno' })).toEqual(['Yes', 'No']);
    expect(ruleAnswers({ type: 'choice', options: [' A ', 'B', '', 'A'] })).toEqual(['A', 'B']);
    expect(ruleAnswers({ type: 'text' })).toEqual([]);
  });

  it('shows a follow-up straight under the answer that opened it', () => {
    expect(shownQuestions([pregnant, allergies], {}).map(s => s.question.id)).toEqual(['q1', 'q2']);
    expect(shownQuestions([pregnant, allergies], { q1: 'Yes' }).map(s => [s.question.id, s.depth]))
      .toEqual([['q1', 0], ['q1a', 1], ['q2', 0]]);
  });

  it('needs every showing required answer', () => {
    expect(readBeforeBookingAnswers([pregnant, allergies], {})).toEqual({ kind: 'missing', label: 'Are you pregnant?' });
    expect(readBeforeBookingAnswers([pregnant], { q1: 'Yes' })).toEqual({ kind: 'missing', label: 'How far along?' });
  });

  it('stops on an answer the provider said can not go ahead, with their reason', () => {
    expect(readBeforeBookingAnswers([pregnant], { q1: 'Yes', q1a: 'First 12 weeks' })).toEqual({
      kind: 'stop',
      label: 'How far along?',
      reason: 'I wait until after the first trimester.',
    });
  });

  it('keeps only answers to questions that are showing', () => {
    expect(readBeforeBookingAnswers([pregnant, allergies], { q1: 'No', q1a: 'First 12 weeks', q2: ' none ' }))
      .toEqual({ kind: 'ok', clean: { q1: 'No', q2: 'none' } });
  });

  it('treats an answer the question does not offer as missing', () => {
    expect(readBeforeBookingAnswers([pregnant], { q1: 'Maybe' }).kind).toBe('missing');
  });

  it('says it cannot go ahead the moment the answer is tapped', () => {
    const stopFirst: IntakeFormQuestion = { ...allergies, id: 'q0', required: true };
    expect(firstStop([stopFirst, pregnant], { q1: 'Yes', q1a: 'First 12 weeks' }))
      .toEqual({ label: 'How far along?', reason: 'I wait until after the first trimester.' });
    expect(firstStop([pregnant], { q1: 'No' })).toBeNull();
  });

  it('drops rules for options that are gone and follow-ups deeper than two', () => {
    const tidy = tidyRules({
      id: 'c', type: 'choice', label: 'Skin', required: true, options: ['Dry', 'Oily'],
      rules: {
        Dry: { then: 'stop', reason: '  ' },
        Gone: { then: 'stop' },
        Oily: {
          then: 'ask',
          followUp: {
            id: 'd1', type: 'yesno', label: 'One', required: true,
            rules: {
              Yes: {
                then: 'ask',
                followUp: {
                  id: 'd2', type: 'yesno', label: 'Two', required: true,
                  rules: { Yes: { then: 'ask', followUp: { id: 'd3', type: 'text', label: 'Three', required: true } } },
                },
              },
            },
          },
        },
      },
    });
    expect(Object.keys(tidy.rules ?? {})).toEqual(['Dry', 'Oily']);
    expect(tidy.rules?.['Dry']).toEqual({ then: 'stop' });
    const one = tidy.rules?.['Oily'];
    const two = one?.then === 'ask' ? one.followUp.rules?.['Yes'] : undefined;
    expect(two?.then).toBe('ask');
    expect(two?.then === 'ask' ? two.followUp.rules : 'x').toBeUndefined();
  });

  it('picks the forms that cover a service', () => {
    const forms = [
      { id: 'a', providerId: 'p', serviceNames: [] as string[] },
      { id: 'b', providerId: 'p', serviceNames: ['Lash lift'] },
      { id: 'c', providerId: 'other', serviceNames: [] as string[] },
    ];
    expect(formsForService(forms, 'p', 'Lash lift').map(f => f.id)).toEqual(['a', 'b']);
    expect(formsForService(forms, 'p', 'Brows').map(f => f.id)).toEqual(['a']);
  });

  it('stands in for the pregnancy tick only when a pregnancy answer can stop the booking', () => {
    expect(formsStopOnPregnancy([{ questions: [pregnant] }])).toBe(true);
    expect(formsStopOnPregnancy([{ questions: [allergies] }])).toBe(false);
    const allFine: IntakeFormQuestion = { id: 'p', type: 'yesno', label: 'Are you pregnant?', required: true };
    expect(formsStopOnPregnancy([{ questions: [allFine] }])).toBe(false);
    const nested: IntakeFormQuestion = {
      id: 'x', type: 'yesno', label: 'Any health changes?', required: true,
      rules: { Yes: { then: 'ask', followUp: {
        id: 'y', type: 'yesno', label: 'Is it a pregnancy?', required: true, rules: { Yes: { then: 'stop' } },
      } } },
    };
    expect(formsStopOnPregnancy([{ questions: [nested] }])).toBe(true);
    const stopsDeeper: IntakeFormQuestion = {
      id: 'z', type: 'yesno', label: 'Are you pregnant?', required: true,
      rules: { Yes: { then: 'ask', followUp: {
        id: 'w', type: 'choice', label: 'Which trimester?', required: true, options: ['First', 'Later'],
        rules: { First: { then: 'stop' } },
      } } },
    };
    expect(formsStopOnPregnancy([{ questions: [stopsDeeper] }])).toBe(true);
    const nestedFine: IntakeFormQuestion = {
      ...nested,
      rules: { Yes: { then: 'ask', followUp: { id: 'y', type: 'yesno', label: 'Is it a pregnancy?', required: true } } },
    };
    expect(formsStopOnPregnancy([{ questions: [nestedFine] }])).toBe(false);
  });

  it('asks for wording and options on every follow-up before saving', () => {
    const blank: IntakeFormQuestion = {
      ...pregnant,
      rules: { Yes: { then: 'ask', followUp: { id: 'f', type: 'yesno', label: ' ', required: true } } },
    };
    expect(followUpProblem([blank])).toBe('Word the follow-up under "Are you pregnant?".');
    const oneOption: IntakeFormQuestion = {
      ...pregnant,
      rules: { Yes: { then: 'ask', followUp: { id: 'f', type: 'choice', label: 'Which?', required: true, options: ['A', ' '] } } },
    };
    expect(followUpProblem([oneOption])).toBe('Give the follow-up "Which?" at least two options.');
    expect(followUpProblem([pregnant, allergies])).toBeNull();
  });

  it('sends each checkout line its own answers, and leaves out lines without any', () => {
    const answers = { answers: { f1: { q1: 'No' } }, stopsOnPregnancy: true };
    expect(beforeBookingEntries([
      { intent: { service_id: 's1', booking_date: '2026-12-24', booking_time: '10:00' }, beforeBooking: answers },
      { intent: { service_id: 's2', booking_date: '2026-12-24', booking_time: '11:00' } },
    ])).toEqual([{ service_id: 's1', booking_date: '2026-12-24', booking_time: '10:00', forms: { f1: { q1: 'No' } } }]);
  });

  it('only drops the pregnancy flag at checkout when a pregnancy answer can stop the booking', () => {
    expect(pregnancyFlagStillShown(false, undefined)).toBe(true);
    expect(pregnancyFlagStillShown(false, { answers: {}, stopsOnPregnancy: true })).toBe(false);
    expect(pregnancyFlagStillShown(false, { answers: {}, stopsOnPregnancy: false })).toBe(true);
    expect(pregnancyFlagStillShown(true, undefined)).toBe(false);
  });
});

describe('payment refused when the questions were skipped', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('fs') as typeof import('fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('path') as typeof import('path');
  const CREATE = readFileSync(join(__dirname, '../../supabase/functions/create-payment-intent/index.ts'), 'utf8');

  it('create-payment-intent checks the saved answers before Stripe is called', () => {
    const check = CREATE.indexOf("code: 'before_booking_answers_required'");
    expect(check).toBeGreaterThan(-1);
    expect(CREATE.indexOf(".eq('asked_before_booking', true)")).toBeLessThan(check);
    expect(check).toBeLessThan(CREATE.indexOf('stripe.paymentIntents.create'));
  });

  it('shows the client a plain line, not the server text', async () => {
    const error = await getPaymentRequestError(null, { code: 'before_booking_answers_required' }, 'fallback');
    expect(error.message).toBe('This artist asks a few questions before you book. Please answer them, then pay.');
  });
});

describe('cart questions checked when Continue is pressed', () => {
  const hair = {
    id: 'f1',
    title: 'Hair consultation',
    providerId: 'p1',
    serviceNames: ['Frontal install'],
    questions: [
      { id: 'h', type: 'choice', label: 'Hair history', required: true, options: ['Virgin', 'Bleached'],
        rules: { Bleached: { then: 'stop' } } },
    ] as IntakeFormQuestion[],
  };
  const line = (id: string, answers?: Record<string, Record<string, string>>, serviceName = 'Frontal install') => ({
    id,
    providerId: 'p1',
    serviceName,
    ...(answers ? { beforeBooking: { answers, stopsOnPregnancy: false } } : {}),
  });

  it('passes a line whose answers still fit the questions', () => {
    expect(cartQuestionProblems([line('a', { f1: { h: 'Virgin' } })], [hair]).size).toBe(0);
  });

  it('asks again when the answers were lost, e.g. the app was reopened', () => {
    expect(cartQuestionProblems([line('a')], [hair]).get('a')).toBe('missing');
  });

  it('asks again when the artist changed the questions since', () => {
    expect(cartQuestionProblems([line('a', { f1: { old: 'Yes' } })], [hair]).get('a')).toBe('missing');
  });

  it('says it can\'t go ahead when an answer now stops the booking', () => {
    expect(cartQuestionProblems([line('a', { f1: { h: 'Bleached' } })], [hair]).get('a')).toBe('stop');
  });

  it('leaves services the questions don\'t cover alone', () => {
    expect(cartQuestionProblems([line('a', undefined, 'Cornrows')], [hair]).size).toBe(0);
  });

  it('needs the tick even when no question is required', () => {
    const optional = { ...hair, questions: [{ ...hair.questions[0]!, required: false }] };
    expect(cartQuestionProblems([line('a')], [optional]).get('a')).toBe('missing');
  });
});
