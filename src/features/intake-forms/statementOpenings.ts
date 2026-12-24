import type { IntakeFormQuestion } from '../../services/databaseService';

// Ready-made openings for a statement the client says yes or no to (owner,
// 2026-12-24). Tapping one adds a yes/no question already started; the artist
// finishes the sentence. Like a template's questions, the words become the
// artist's own content, so they aren't translated.
export const STATEMENT_OPENINGS = [
  'I can confirm',
  'I understand',
  'Do you acknowledge',
  'I agree that',
] as const;

export type StatementOpening = (typeof STATEMENT_OPENINGS)[number];

/** The new question for an opening. Answering it is required. On a form asked
 *  before booking, "No" starts as "Can't go ahead" (owner, 2026-12-24), which
 *  the artist can change under the question like any other rule. */
export function statementQuestion(
  opening: StatementOpening,
  askBeforeBooking: boolean,
): Omit<IntakeFormQuestion, 'id'> {
  return {
    type: 'yesno',
    label: `${opening} `,
    required: true,
    ...(askBeforeBooking ? { rules: { No: { then: 'stop' as const } } } : {}),
  };
}
