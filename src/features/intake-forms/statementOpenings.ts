import type { IntakeFormQuestion } from '../../services/databaseService';

// Ready-made openings for a statement the client ticks to agree to (owner,
// 2026-12-24: a tick, not yes or no). Tapping one adds the statement already
// started; the artist finishes the sentence. Like a template's questions, the
// words become the artist's own content, so they aren't translated.
export const STATEMENT_OPENINGS = [
  'I can confirm',
  'I understand',
  'I acknowledge',
  'I agree that',
] as const;

export type StatementOpening = (typeof STATEMENT_OPENINGS)[number];

/** The new statement for an opening: a policy-type question with no policy
 *  text, which the client must tick. Unticked, the form can't be sent and a
 *  before-booking form won't let them book. */
export function statementQuestion(opening: StatementOpening): Omit<IntakeFormQuestion, 'id'> {
  return { type: 'policy', statement: true, label: `${opening} `, required: true };
}

/** A tick-to-agree statement rather than a policy with its own text. */
export function isStatement(question: Pick<IntakeFormQuestion, 'type' | 'statement'>): boolean {
  return question.type === 'policy' && question.statement === true;
}
