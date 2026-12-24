import { STATEMENT_OPENINGS, statementQuestion } from '../features/intake-forms/statementOpenings';
import { ruleFor, tidyRules } from '../features/intake-forms/answerRules';
import * as fs from 'fs';
import * as path from 'path';

describe('statement openings for form questions', () => {
  it('offers the four openings the owner asked for, in order', () => {
    expect(STATEMENT_OPENINGS).toEqual(['I can confirm', 'I understand', 'Do you acknowledge', 'I agree that']);
  });

  it('adds a required yes/no question already started, ready to finish', () => {
    expect(statementQuestion('I understand', false)).toEqual({ type: 'yesno', label: 'I understand ', required: true });
  });

  it('on a before-booking form, No starts as cannot go ahead and survives saving', () => {
    const q = { id: 'q1', ...statementQuestion('I agree that', true) };
    expect(ruleFor(q, 'No')).toEqual({ then: 'stop' });
    expect(ruleFor(q, 'Yes')).toBeNull();
    expect(tidyRules(q).rules).toEqual({ No: { then: 'stop' } });
  });

  it('the form builder shows them next to Add question', () => {
    const src = fs.readFileSync(path.join(__dirname, '../screens/provider/ProviderIntakeFormScreen.tsx'), 'utf8');
    expect(src).toContain('STATEMENT_OPENINGS.map');
    expect(src).toContain('statementQuestion(opening, askBeforeBooking)');
  });
});
