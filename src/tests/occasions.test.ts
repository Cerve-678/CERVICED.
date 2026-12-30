import { OCCASIONS, activeOccasions, type Occasion } from '../config/occasions';
import { en } from '../i18n';

const at = (iso: string) => new Date(iso);
const idAt = (iso: string, list?: readonly Occasion[]) => activeOccasions(at(iso), list)[0]?.id ?? null;
const idsAt = (iso: string) => activeOccasions(at(iso)).map(occasion => occasion.id);

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('the occasion calendar', () => {
  it('shows this year\'s New Year\'s Eve now, and nothing over Christmas Day', () => {
    expect(idAt('2026-12-30T12:00:00Z')).toBe('new-years-eve-2026');
    expect(idAt('2026-12-25T12:00:00Z')).toBeNull();
  });

  it('shows every occasion that is on, each its own panel, the soonest day first', () => {
    expect(idsAt('2026-12-30T12:00:00Z')).toEqual(['new-years-eve-2026']);
    expect(idsAt('2027-01-01T12:00:00Z')).toEqual(['back-to-school-jan-2027']);
    expect(idsAt('2027-01-04T12:00:00Z')).toEqual(['back-to-school-jan-2027']);
    expect(idsAt('2027-03-07T12:00:00Z')).toEqual(['mothers-day-2027', 'eid-al-fitr-2027']);
  });

  it('never shows Back to school on the same day as New Year\'s Eve (owner, 2026-12-30)', () => {
    const school = OCCASIONS.filter(occasion => occasion.nameKey === 'discover.occasion.backToSchool');
    const newYear = OCCASIONS.filter(occasion => occasion.nameKey === 'discover.occasion.newYearsEve');
    for (const a of school) {
      for (const b of newYear) {
        expect(a.start > b.end || a.end < b.start).toBe(true);
      }
    }
  });

  it('finds the occasion on a day inside its window, both ends included', () => {
    expect(idAt('2027-02-01T09:00:00Z')).toBe('valentines-2027');
    expect(idAt('2027-02-14T22:00:00Z')).toBe('valentines-2027');
    expect(idAt('2027-02-15T09:00:00Z')).toBeNull();
    expect(idAt('2027-10-31T12:00:00Z')).toBe('halloween-2027');
    expect(idAt('2027-12-31T12:00:00Z')).toBe('new-years-eve-2027');
    expect(idAt('2027-01-04T12:00:00Z')).toBe('back-to-school-jan-2027');
    expect(idAt('2027-01-09T12:00:00Z')).toBeNull();
    expect(idAt('2027-04-09T12:00:00Z')).toBe('back-to-school-apr-2027');
  });

  it('reads the UK date, not the UTC one', () => {
    // 23:30 UTC on 30 June is 00:30 on 1 July in British Summer Time.
    expect(idAt('2027-06-30T23:30:00Z')).toBe('prom-2027');
    expect(idAt('2027-07-05T23:30:00Z')).toBeNull(); // 6 July in the UK
    // In winter the UK is on UTC.
    expect(idAt('2027-01-31T23:30:00Z')).toBeNull();
  });

  it('lets the occasion whose day comes first win an overlap until that day has passed', () => {
    // Mother's Day (7 March) and Eid al-Fitr (from 7 March) overlap on the 7th.
    expect(idAt('2027-03-07T12:00:00Z')).toBe('mothers-day-2027');
    expect(idAt('2027-03-08T12:00:00Z')).toBe('eid-al-fitr-2027');
  });

  it('applies the overlap rule whatever order the list is in', () => {
    const long: Occasion = { ...OCCASIONS[0]!, id: 'long', start: '2027-01-01', end: '2027-01-31' };
    const short: Occasion = { ...OCCASIONS[0]!, id: 'short', start: '2027-01-10', end: '2027-01-14' };
    for (const list of [[long, short], [short, long]]) {
      expect(idAt('2027-01-05T12:00:00Z', list)).toBe('long');
      expect(idAt('2027-01-12T12:00:00Z', list)).toBe('short');
      expect(idAt('2027-01-14T12:00:00Z', list)).toBe('short');
      expect(idAt('2027-01-15T12:00:00Z', list)).toBe('long');
    }
  });

  it('is well formed: dates in order, unique ids, names that exist, real treatments', () => {
    const ids = new Set<string>();
    for (const occasion of OCCASIONS) {
      expect(occasion.start <= occasion.end).toBe(true);
      expect(occasion.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(occasion.end).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(ids.has(occasion.id)).toBe(false);
      ids.add(occasion.id);
      expect(en[occasion.nameKey]).toBeTruthy();
      expect(occasion.categories.length).toBeGreaterThan(0);
      for (const category of occasion.categories) {
        expect(['HAIR', 'NAILS', 'LASHES', 'BROWS', 'MUA', 'AESTHETICS']).toContain(category);
      }
    }
  });

  it('keeps every panel title legible: at least 4.5:1 in light and dark', () => {
    const low = OCCASIONS.flatMap(occasion =>
      (['light', 'dark'] as const)
        .map(mode => ({ id: `${occasion.id} ${mode}`, ratio: contrast(occasion.colours[mode].ink, occasion.colours[mode].panel) }))
        .filter(entry => entry.ratio < 4.5),
    );
    expect(low).toEqual([]);
  });

  it('never shows Skin on Back to school, which under-18s see too', () => {
    const backToSchool = OCCASIONS.filter(occasion => occasion.id.startsWith('back-to-school'));
    expect(backToSchool.length).toBeGreaterThan(0);
    for (const occasion of backToSchool) {
      expect(occasion.categories).not.toContain('AESTHETICS');
      expect(occasion.categories.length).toBeGreaterThan(1);
    }
  });
});
