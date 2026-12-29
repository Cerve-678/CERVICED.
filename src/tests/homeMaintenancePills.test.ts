import { homeMaintenanceItems, HOME_MAINTENANCE_MAX, presentMaintenanceItem } from '../features/maintenance/presentation';
import { maintenancePillCards } from '../features/home/maintenancePills';
import type { MaintenanceItem } from '../types/maintenance';

const TODAY = '2026-12-22';
function item(p: Partial<MaintenanceItem>): MaintenanceItem {
  return {
    id: 'x', kind: 'service', origin: 'booking', title: 'Lash infill', typeKey: 'lash_infill',
    providerId: 'p1', serviceId: 's1', providerName: 'Lash by Amara', repeatWeeks: 3, intervalEdited: false,
    intervalSource: 'default', learnedDays: null, learnedFrom: null,
    lastDoneOn: '2026-12-05', dueOn: '2026-12-26', eventOn: null, paused: false,
    note: null, pendingSince: null, createdAt: '2026-12-05T10:00:00Z', ...p,
  };
}
const covered = (serviceIds: string[]) => ({ serviceIds: new Set(serviceIds), providerIds: new Set<string>() });

describe('homeMaintenanceItems', () => {
  it('puts what needs the client first, then what is coming up, by date', () => {
    const items = [
      item({ id: 'later', serviceId: 's-later', dueOn: '2027-02-01' }),
      item({ id: 'soon', serviceId: 's-soon', dueOn: '2026-12-26' }),
      item({ id: 'over', serviceId: 's-over', dueOn: '2026-12-20' }),
    ];
    expect(homeMaintenanceItems(items, TODAY).map(p => p.item.id)).toEqual(['over', 'soon', 'later']);
  });

  it(`shows at most ${HOME_MAINTENANCE_MAX}`, () => {
    const items = Array.from({ length: 6 }, (_, i) => item({ id: `i${i}`, serviceId: `s${i}`, dueOn: `2026-12-2${i + 3}` }));
    expect(homeMaintenanceItems(items, TODAY)).toHaveLength(HOME_MAINTENANCE_MAX);
  });

  it('leaves out booked, paused and unanswered items', () => {
    const items = [
      item({ id: 'booked', serviceId: 'sb' }),
      item({ id: 'paused', serviceId: 'sp', paused: true }),
      item({ id: 'ask', serviceId: 'sa', pendingSince: '2026-12-21T10:00:00Z' }),
      item({ id: 'shown', serviceId: 'ss' }),
    ];
    expect(homeMaintenanceItems(items, TODAY, covered(['sb'])).map(p => p.item.id)).toEqual(['shown']);
  });
});

describe('maintenancePillCards', () => {
  const card = (p: Partial<MaintenanceItem>) => {
    const it = item(p);
    const [first] = maintenancePillCards([{ item: it, view: presentMaintenanceItem(it, TODAY) }]);
    if (!first) throw new Error('expected one pill');
    return first;
  };

  it('says the date, with the artist, and marks it as needing the client within the week', () => {
    const it = card({});
    expect(it).toEqual({
      id: 'x', title: 'Lash infill', providerName: 'Lash by Amara', initials: 'LA', when: 'Sat 26 Dec', urgent: true,
      progressPercent: it.progressPercent,
    });
  });

  it('carries how far through its gap it is, for the Due soon bar', () => {
    const it = item({});
    expect(card({}).progressPercent).toBe(presentMaintenanceItem(it, TODAY).progressPercent);
  });

  it('counts days over and says Today in the countdown words Maintenance uses', () => {
    expect(card({ dueOn: '2026-12-20' }).when).toBe('2 days over');
    expect(card({ dueOn: '2026-12-21' }).when).toBe('1 day over');
    expect(card({ dueOn: TODAY }).when).toBe('Today');
  });

  it('is not urgent when it is further off, and uses the item for initials with no artist', () => {
    const later = card({ dueOn: '2027-02-01', providerName: null, title: 'Wash day' });
    expect(later.urgent).toBe(false);
    expect(later.initials).toBe('WD');
    expect(later.when).toBe('Mon 1 Feb');
  });
});
