import { dayPartOf, greetingName, homeDateLine, homeGreeting } from '../features/home/homeGreeting';

describe('homeGreeting', () => {
  it.each([
    [new Date(2026, 11, 29, 6, 0), 'Morning, Amara'],
    [new Date(2026, 11, 29, 11, 59), 'Morning, Amara'],
    [new Date(2026, 11, 29, 12, 0), 'Afternoon, Amara'],
    [new Date(2026, 11, 29, 17, 59), 'Afternoon, Amara'],
    [new Date(2026, 11, 29, 18, 0), 'Evening, Amara'],
    [new Date(2026, 11, 29, 23, 30), 'Evening, Amara'],
  ])('%s reads %s', (date, text) => {
    expect(homeGreeting(date, 'Amara Okafor')).toBe(text);
  });

  it('greets without a name when the account has none', () => {
    expect(homeGreeting(new Date(2026, 11, 29, 14, 0), null)).toBe('Good afternoon');
    expect(homeGreeting(new Date(2026, 11, 29, 9, 0), '   ')).toBe('Good morning');
  });

  it('uses the first name only', () => {
    expect(greetingName('  Amara  Okafor ')).toBe('Amara');
    expect(dayPartOf(new Date(2026, 11, 29, 0, 5))).toBe('morning');
  });
});

describe('homeDateLine', () => {
  it('reads the day and date in capitals', () => {
    expect(homeDateLine(new Date(2026, 11, 29, 14, 0))).toBe('TUESDAY 29 DECEMBER');
  });
});
