// What stops a form's answers from being sent. The app's form screen and the
// website's booking page check the same things; the server checks them again
// (save_intake_form_answers).

import type { IntakeFormQuestion } from '../../services/databaseService';

export type FormAnswerProblem =
  | { kind: 'question'; label: string }
  | { kind: 'signature' }
  | { kind: 'consent' };

/** The first thing still missing, in the order the form asks for it; null when
 *  the answers can go. */
export function formAnswerProblem(
  form: { questions: IntakeFormQuestion[]; requiresSignature: boolean },
  answers: Record<string, string>,
  signature: string,
  consent: boolean,
): FormAnswerProblem | null {
  const missing = form.questions.find(q => q.required && !answers[q.id]?.trim());
  if (missing) return { kind: 'question', label: missing.label };
  if (form.requiresSignature && !signature.trim()) return { kind: 'signature' };
  return consent ? null : { kind: 'consent' };
}
