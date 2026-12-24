// Before-you-book questions: what each answer leads to.
//
// A provider can set a saved form to be asked before the client books. Under a
// yes/no or choice question, each answer can carry a rule:
//   - none: that answer is fine
//   - stop: the client can't book this service (with the provider's reason,
//     if they wrote one)
//   - ask:  one more question, which can carry rules of its own
// Follow-ups go two deep at most. The database reads answers the same way
// (read_before_booking_answers, migration 20261220200000) and refuses a
// booking this file would refuse, so the two must stay in step.

import type { AnswerRule, IntakeFormQuestion } from '../../services/databaseService';

/** A follow-up can itself ask one more; no deeper. */
export const MAX_FOLLOW_UP_DEPTH = 2;

const MAX_ANSWER_LENGTH = 2000;

/** The answers a rule can hang off: Yes/No, or a choice's options. */
export function ruleAnswers(question: Pick<IntakeFormQuestion, 'type' | 'options'>): string[] {
  if (question.type === 'yesno') return ['Yes', 'No'];
  if (question.type === 'choice') {
    return [...new Set((question.options ?? []).map(o => o.trim()).filter(Boolean))];
  }
  return [];
}

/** The rule set for one answer, if any. */
export function ruleFor(question: IntakeFormQuestion, answer: string): AnswerRule | null {
  if (question.type !== 'yesno' && question.type !== 'choice') return null;
  return question.rules?.[answer.trim()] ?? null;
}

/** Drops rules for answers the question no longer offers (an option renamed or
 *  removed), and any follow-up deeper than the database reads. */
export function tidyRules(question: IntakeFormQuestion, depth = 0): IntakeFormQuestion {
  const { rules, ...rest } = question;
  const offered = ruleAnswers(question);
  if (!rules || offered.length === 0) return rest;
  const kept: Record<string, AnswerRule> = {};
  for (const answer of offered) {
    const rule = rules[answer];
    if (!rule) continue;
    if (rule.then === 'stop') {
      const reason = rule.reason?.trim();
      kept[answer] = reason ? { then: 'stop', reason } : { then: 'stop' };
    } else if (rule.then === 'ask' && depth < MAX_FOLLOW_UP_DEPTH) {
      kept[answer] = { then: 'ask', followUp: tidyRules(rule.followUp, depth + 1) };
    }
  }
  return Object.keys(kept).length > 0 ? { ...rest, rules: kept } : rest;
}

/** Why a before-booking form's follow-ups can't be saved yet, or null. The
 *  form's own questions are checked by sendForms.formProblem. */
export function followUpProblem(questions: readonly IntakeFormQuestion[]): string | null {
  const walk = (q: IntakeFormQuestion, parent: string): string | null => {
    for (const rule of Object.values(q.rules ?? {})) {
      if (rule.then !== 'ask') continue;
      const f = rule.followUp;
      if (!f.label.trim()) return `Word the follow-up under "${parent}".`;
      if (f.type === 'choice' && ruleAnswers(f).length < 2) {
        return `Give the follow-up "${f.label.trim()}" at least two options.`;
      }
      const inner = walk(f, f.label.trim());
      if (inner) return inner;
    }
    return null;
  };
  for (const q of questions) {
    const problem = walk(q, q.label.trim());
    if (problem) return problem;
  }
  return null;
}

export interface ShownQuestion {
  question: IntakeFormQuestion;
  /** 0 for the form's own questions, 1–2 for follow-ups. */
  depth: number;
}

/** The questions the client sees right now, in order: each follow-up sits
 *  straight under the answer that opened it. */
export function shownQuestions(
  questions: readonly IntakeFormQuestion[],
  answers: Record<string, string>,
  depth = 0,
): ShownQuestion[] {
  if (depth > MAX_FOLLOW_UP_DEPTH) return [];
  const out: ShownQuestion[] = [];
  for (const question of questions) {
    out.push({ question, depth });
    const answer = answers[question.id]?.trim();
    const rule = answer ? ruleFor(question, answer) : null;
    if (rule?.then === 'ask') out.push(...shownQuestions([rule.followUp], answers, depth + 1));
  }
  return out;
}

export type BeforeBookingRead =
  | { kind: 'ok'; clean: Record<string, string> }
  | { kind: 'missing'; label: string }
  | { kind: 'stop'; label: string; reason: string | null };

function validAnswer(question: IntakeFormQuestion, answer: string): boolean {
  if (answer.length > MAX_ANSWER_LENGTH) return false;
  if (question.type === 'yesno') return answer === 'Yes' || answer === 'No';
  if (question.type === 'policy') return answer === 'Acknowledged';
  if (question.type === 'choice') return ruleAnswers(question).includes(answer);
  return true;
}

/** Reads a form's answers as the database will: in order, the first missing
 *  answer or the first answer that stops the booking. `clean` keeps only
 *  answers to questions that are showing, so an answer under a follow-up the
 *  client backed out of is never sent. */
export function readBeforeBookingAnswers(
  questions: readonly IntakeFormQuestion[],
  answers: Record<string, string>,
): BeforeBookingRead {
  const clean: Record<string, string> = {};
  for (const { question } of shownQuestions(questions, answers)) {
    const answer = answers[question.id]?.trim() ?? '';
    if (!answer) {
      if (question.required) return { kind: 'missing', label: question.label };
      continue;
    }
    if (!validAnswer(question, answer)) return { kind: 'missing', label: question.label };
    clean[question.id] = answer;
    const rule = ruleFor(question, answer);
    if (rule?.then === 'stop') {
      return { kind: 'stop', label: question.label, reason: rule.reason?.trim() || null };
    }
  }
  return { kind: 'ok', clean };
}

/** The first answer given so far that stops the booking, whatever is still
 *  unanswered above it: the sheet says so the moment it's tapped. */
export function firstStop(
  questions: readonly IntakeFormQuestion[],
  answers: Record<string, string>,
): { label: string; reason: string | null } | null {
  for (const { question } of shownQuestions(questions, answers)) {
    const answer = answers[question.id]?.trim();
    const rule = answer ? ruleFor(question, answer) : null;
    if (rule?.then === 'stop') return { label: question.label, reason: rule.reason?.trim() || null };
  }
  return null;
}

export interface BeforeBookingForm {
  id: string;
  providerId: string;
  title: string;
  questions: IntakeFormQuestion[];
  /** Empty = every service. */
  serviceNames: string[];
}

/** The before-booking forms that cover one service, as the database picks
 *  them: a form with no services named covers them all. */
export function formsForService<T extends Pick<BeforeBookingForm, 'providerId' | 'serviceNames'>>(
  forms: readonly T[],
  providerId: string,
  serviceName: string,
): T[] {
  return forms.filter(f =>
    f.providerId === providerId && (f.serviceNames.length === 0 || f.serviceNames.includes(serviceName)));
}

/** Each cart line's answers read against the artist's questions as they are
 *  now, so the cart can say what's wrong when Continue is pressed rather than
 *  the payment being refused later. 'missing': the questions need answering
 *  (again): the answers were never given, were lost when the app was reopened
 *  (they're never saved to the phone), or the artist has changed the questions
 *  since. 'stop': an answer means the booking can't go ahead. A line with no
 *  provider id is left to checkout's own "incomplete" check. */
export function cartQuestionProblems(
  lines: readonly {
    id: string;
    providerId?: string | undefined;
    serviceName: string;
    beforeBooking?: BeforeBookingResult | undefined;
  }[],
  forms: readonly BeforeBookingForm[],
): Map<string, 'missing' | 'stop'> {
  const problems = new Map<string, 'missing' | 'stop'>();
  for (const line of lines) {
    if (!line.providerId) continue;
    const covering = formsForService(forms, line.providerId, line.serviceName);
    if (covering.length === 0) continue;
    // No answers at all also means no consent tick, which the server needs.
    if (!line.beforeBooking) {
      problems.set(line.id, 'missing');
      continue;
    }
    const reads = covering.map(f => readBeforeBookingAnswers(f.questions, line.beforeBooking?.answers[f.id] ?? {}));
    if (reads.some(r => r.kind === 'stop')) problems.set(line.id, 'stop');
    else if (reads.some(r => r.kind === 'missing')) problems.set(line.id, 'missing');
  }
  return problems;
}

/** The client's answers for one booking: form id → question id → answer. */
export type BeforeBookingAnswers = Record<string, Record<string, string>>;

/** What the booking sheet hands on when a provider asks questions before
 *  booking: the answers, with the consent tick already given (the sheet
 *  doesn't continue without it). */
export interface BeforeBookingResult {
  answers: BeforeBookingAnswers;
  /** A pregnancy question can stop the booking, so checkout doesn't ask again. */
  stopsOnPregnancy: boolean;
}

/** Whether an answer to this question, or to a follow-up under it, can stop
 *  the booking. */
function canStop(q: IntakeFormQuestion): boolean {
  return Object.values(q.rules ?? {}).some(rule =>
    rule.then === 'stop' || (rule.then === 'ask' && canStop(rule.followUp)));
}

/** Whether these forms ask about pregnancy AND an answer to it can stop the
 *  booking. Only then does the provider's own question stand in for the
 *  checkout's pregnancy tick (owner, 2026-12-20): a pregnancy question whose
 *  every answer is "That's fine" still leaves the tick at checkout. Matches
 *  the question's own wording. */
export function formsStopOnPregnancy(forms: readonly Pick<BeforeBookingForm, 'questions'>[]): boolean {
  const stops = (q: IntakeFormQuestion): boolean =>
    (/pregnan/i.test(q.label) && canStop(q)) ||
    Object.values(q.rules ?? {}).some(rule => rule.then === 'ask' && stops(rule.followUp));
  return forms.some(f => f.questions.some(stops));
}

/** One held booking's answers for save_before_booking_answers, named as
 *  prepare_checkout was sent the booking. Pairs each checkout line with the
 *  answers its booking sheet gave; lines without any are left out (the
 *  server then refuses a line whose service needed them). */
export function beforeBookingEntries(
  lines: readonly {
    intent: { service_id: string; booking_date: string; booking_time: string };
    beforeBooking?: BeforeBookingResult | undefined;
  }[],
): { service_id: string; booking_date: string; booking_time: string; forms: BeforeBookingAnswers }[] {
  return lines.flatMap(({ intent, beforeBooking }) => beforeBooking
    ? [{
        service_id: intent.service_id,
        booking_date: intent.booking_date,
        booking_time: intent.booking_time,
        forms: beforeBooking.answers,
      }]
    : []);
}

/** Whether checkout still has to point out a service's pregnancy flag: not
 *  when the provider's own pregnancy question can already stop the booking. */
export function pregnancyFlagStillShown(
  isPregnancySafe: boolean,
  beforeBooking: BeforeBookingResult | undefined,
): boolean {
  return !isPregnancySafe && !beforeBooking?.stopsOnPregnancy;
}
