import { STATEMENT_OPENINGS, isStatement, statementQuestion } from '../features/intake-forms/statementOpenings';
import { readBeforeBookingAnswers } from '../features/intake-forms/answerRules';
import { formProblem } from '../features/intake-forms/sendForms';
import * as fs from 'fs';
import * as path from 'path';

describe('statements the client ticks', () => {
  it('offers the four openings, as statements', () => {
    expect(STATEMENT_OPENINGS).toEqual(['I can confirm', 'I understand', 'I acknowledge', 'I agree that']);
  });

  it('adds a required tick-to-agree statement, already started', () => {
    expect(statementQuestion('I understand')).toEqual({ type: 'policy', statement: true, label: 'I understand ', required: true });
    expect(isStatement(statementQuestion('I agree that'))).toBe(true);
    expect(isStatement({ type: 'policy' })).toBe(false);
  });

  it('needs no policy text to be saved, once the sentence is finished', () => {
    const q = { ...statementQuestion('I agree that'), label: 'I agree that photos can be shared' };
    expect(formProblem([q])).toBeNull();
    expect(formProblem([{ type: 'policy', label: 'Cancellation policy', body: '' }])).toMatch(/policy text/);
  });

  it('before booking, an unticked statement holds the booking and a ticked one lets it through', () => {
    const q = { id: 'q1', ...statementQuestion('I can confirm'), label: 'I can confirm I have had a patch test' };
    expect(readBeforeBookingAnswers([q], {}).kind).toBe('missing');
    expect(readBeforeBookingAnswers([q], { q1: 'Acknowledged' }).kind).toBe('ok');
  });

  it('the form builder and the client form both know them', () => {
    const builder = fs.readFileSync(path.join(__dirname, '../screens/provider/ProviderIntakeFormScreen.tsx'), 'utf8');
    expect(builder).toContain('STATEMENT_OPENINGS.map');
    expect(builder).toContain('statementQuestion(opening)');
    const fields = fs.readFileSync(path.join(__dirname, '../features/intake-forms/FormFields.tsx'), 'utf8');
    expect(fields).toContain('isStatement(question)');
    expect(fields).toContain('accessibilityRole="checkbox"');
  });
});
