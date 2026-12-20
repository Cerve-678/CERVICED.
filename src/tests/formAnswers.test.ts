import { formAnswerProblem } from '../features/intake-forms/formAnswers';
import type { IntakeFormQuestion } from '../services/databaseService';

const questions: IntakeFormQuestion[] = [
  { id: 'a', type: 'yesno', label: 'Any allergies?', required: true },
  { id: 'b', type: 'text', label: 'Anything else?', required: false },
];
const signed = { questions, requiresSignature: true };

describe('formAnswerProblem', () => {
  it('names the first required question without an answer', () => {
    expect(formAnswerProblem(signed, { b: 'No' }, '', false)).toEqual({ kind: 'question', label: 'Any allergies?' });
    expect(formAnswerProblem(signed, { a: '  ' }, 'Ivy', true)).toEqual({ kind: 'question', label: 'Any allergies?' });
  });

  it('then asks for the signature, only when the form wants one', () => {
    expect(formAnswerProblem(signed, { a: 'No' }, ' ', true)).toEqual({ kind: 'signature' });
    expect(formAnswerProblem({ questions, requiresSignature: false }, { a: 'No' }, '', true)).toBeNull();
  });

  it('never lets answers go without the tick', () => {
    expect(formAnswerProblem(signed, { a: 'No' }, 'Ivy Lane', false)).toEqual({ kind: 'consent' });
    expect(formAnswerProblem(signed, { a: 'No' }, 'Ivy Lane', true)).toBeNull();
  });
});
