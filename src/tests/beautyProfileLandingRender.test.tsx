import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BeautyProfileLanding } from '../features/beauty-profile/BeautyProfileLanding';
import { YourLook } from '../features/maintenance/YourLook';
import { buildMaintenanceSuggestions, EMPTY_SETUP_ANSWERS } from '../utils/maintenanceSuggestions';
import { NextUpCard } from '../features/maintenance/NextUpCard';
import { MaintenanceHowTo } from '../features/maintenance/MaintenanceHowTo';
import { groupMaintenanceItems, nextUpFrom } from '../features/maintenance/presentation';
import type { MaintenanceState } from '../features/maintenance/useMaintenance';
import { semanticColors } from '../features/maintenance/ui';
import { clientLightTheme } from '../constants/theme';
import type { AppTheme } from '../constants/theme';
import { EMPTY_BEAUTY_DATA, type BeautyData } from '../types/beautyProfile';
import type { MaintenanceItem } from '../types/maintenance';
import { computeBeautyProfileStats } from '../utils/beautyProfileStats';
import { dateToYMD } from '../utils/dateUtils';

jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({ isDarkMode: false, palette: jest.requireActual('../constants/theme').clientLightTheme, theme: {} }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('../components/ThemedBackground', () => {
  const { View } = jest.requireActual('react-native');
  return { ThemedBackground: View };
});
jest.mock('../components/FocusAwareStatusBar', () => ({ FocusAwareStatusBar: () => null }));
jest.mock('../i18n', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string | number>) => (params ? `${key} ${JSON.stringify(params)}` : key),
  }),
}));

const P = clientLightTheme as unknown as AppTheme;
const S = semanticColors(false);
const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const NONE = { serviceIds: new Set<string>(), providerIds: new Set<string>() };

function item(p: Partial<MaintenanceItem>): MaintenanceItem {
  const today = dateToYMD(new Date());
  return {
    id: 'x', kind: 'service', origin: 'booking', title: 'Lash infill', typeKey: 'lash_infill',
    providerId: 'p1', serviceId: 's1', providerName: 'Lash Lab', repeatWeeks: 3, intervalEdited: false,
    intervalSource: 'default', learnedDays: null, learnedFrom: null,
    lastDoneOn: today, dueOn: today, eventOn: null, paused: false,
    note: null, pendingSince: null, createdAt: `${today}T10:00:00Z`, ...p,
  };
}

function maintenanceState(items: MaintenanceItem[]): MaintenanceState {
  const noop = () => Promise.resolve();
  return {
    loading: false, error: false, items, settings: null,
    context: { prep: [], aftercare: [], upcomingServiceIds: [], upcomingProviderIds: [], pastProviders: [] } as never,
    coverage: NONE, remindersOn: null,
    reload: noop, addItems: noop, updateItem: noop, deleteItem: noop, saveSettings: noop, setRemindersOn: noop,
  };
}

function renderLanding(profile: Partial<BeautyData>, items: MaintenanceItem[] = [], handlers: Partial<React.ComponentProps<typeof BeautyProfileLanding>> = {}) {
  const data = { ...EMPTY_BEAUTY_DATA, ...profile };
  return render(
    <BeautyProfileLanding
      firstName="Jess"
      profile={data}
      stats={computeBeautyProfileStats(data)}
      maintenance={maintenanceState(items)}
      circle={{ isPrivate: true, requests: 0 }}
      onBack={jest.fn()}
      onEditCategory={jest.fn()}
      onOpenAllProfile={jest.fn()}
      onOpenMaintenance={jest.fn()}
      onOpenSetup={jest.fn()}
      onOpenCircle={jest.fn()}
      onBook={jest.fn()}
      busyItemId={null}
      todo={[]}
      onOpenTodoField={jest.fn()}
      onOpenAccountDetails={jest.fn()}
      onFindIdea={jest.fn()}
      {...handlers}
    />,
  );
}

describe('the Beauty Profile landing (design C)', () => {
  it('says hello, heads the cards "Your Beauty Profile", and shows each area\'s answer', () => {
    renderLanding({ hairType: ['Curly 3B'], skinType: ['Combination'], nailShape: ['Almond'], nailLength: ['Medium'] });
    expect(screen.getByText('BEAUTYPROFILE.HELLO.TITLE {"NAME":"JESS"}')).toBeTruthy();
    expect(screen.getByText('PROFILE.FORYOU.BEAUTY.TITLE')).toBeTruthy();
    // On the Hair card, and in Your look's title too.
    expect(screen.getAllByText('CURLY 3B').length).toBeGreaterThan(0);
    expect(screen.getByText('COMBINATION')).toBeTruthy();
    expect(screen.getByText('ALMOND · MEDIUM')).toBeTruthy();
  });

  it('opens the editor for the card tapped', () => {
    const onEditCategory = jest.fn();
    renderLanding({ hairType: ['Curly 3B'] }, [], { onEditCategory });
    fireEvent.press(screen.getByLabelText('beautyProfile.hello.hair, Curly 3B'));
    expect(onEditCategory).toHaveBeenCalledWith('hair');
  });

  it('asks to finish Health & Safety until it is started', () => {
    renderLanding({});
    expect(screen.getByText('BEAUTYPROFILE.HELLO.FINISH')).toBeTruthy();
  });

  it('lists the schedule with Book on what is due', () => {
    const due = item({ id: 'd', title: 'Brow lamination' });
    const later = item({ id: 'l', title: 'Gel nails', dueOn: '2099-12-01' });
    const onBook = jest.fn();
    renderLanding({}, [later, due], { onBook });
    expect(screen.getByText('Brow lamination')).toBeTruthy();
    expect(screen.getByText('Gel nails')).toBeTruthy();
    expect(screen.getByText('beautyProfile.hello.scheduleSub {"done":1,"total":2}')).toBeTruthy();
    fireEvent.press(screen.getByText('beautyProfile.hello.book'));
    expect(onBook).toHaveBeenCalledWith(due);
  });

  it('points to the appointments waiting for an answer, and keeps them off the schedule', () => {
    const onOpenMaintenance = jest.fn();
    const asked = item({ id: 'a', title: 'BIAB infill', pendingSince: '2026-12-05T18:00:00Z' });
    const due = item({ id: 'd', title: 'Brow lamination' });
    renderLanding({}, [asked, due], { onOpenMaintenance });
    expect(screen.queryByText('BIAB infill')).toBeNull();
    expect(screen.getByText('beautyProfile.hello.scheduleSub {"done":0,"total":1}')).toBeTruthy();
    fireEvent.press(screen.getByText('beautyProfile.hello.asksOne'));
    expect(onOpenMaintenance).toHaveBeenCalled();
  });

  it('offers setup when there is nothing on the schedule yet', () => {
    const onOpenSetup = jest.fn();
    renderLanding({}, [], { onOpenSetup });
    fireEvent.press(screen.getByText('beautyProfile.hello.scheduleEmpty'));
    expect(onOpenSetup).toHaveBeenCalled();
  });
});

describe('the big Maintenance card', () => {
  it('shows the countdown and runs Book, Done it and Snooze for the item', () => {
    const due = item({ id: 'd', title: 'Gel nails' });
    const nextUp = nextUpFrom(groupMaintenanceItems([due], dateToYMD(new Date()), NONE));
    const onBook = jest.fn();
    const onDone = jest.fn();
    const onSnooze = jest.fn();
    render(
      <NextUpCard nextUp={nextUp} P={P} t={t as never} onBook={onBook} onDone={onDone} onSnooze={onSnooze} busyItemId={null} />,
    );
    expect(screen.getByText('Gel nails')).toBeTruthy();
    fireEvent.press(screen.getByText('MAINTENANCE.ACTION.BOOK'));
    fireEvent.press(screen.getByText('MAINTENANCE.ACTION.DONEIT'));
    fireEvent.press(screen.getByText('MAINTENANCE.ACTION.SNOOZEWEEK'));
    expect(onBook).toHaveBeenCalledWith(due);
    expect(onDone).toHaveBeenCalledWith(due);
    expect(onSnooze).toHaveBeenCalledWith(due);
  });

  it('reads all clear with nothing due', () => {
    render(
      <NextUpCard nextUp={{ due: null, upcoming: null }} P={P} t={t as never} onBook={jest.fn()} onDone={jest.fn()} onSnooze={jest.fn()} busyItemId={null} />,
    );
    expect(screen.getByText('maintenance.next.nothingDue')).toBeTruthy();
    expect(screen.queryByText('MAINTENANCE.ACTION.BOOK')).toBeNull();
  });
});

describe('How Maintenance works', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('plays through three frames, back to the first, and lets you jump to one', () => {
    render(<MaintenanceHowTo visible onClose={jest.fn()} P={P} S={S} t={t as never} />);
    expect(screen.getByText('maintenance.howto.frame1')).toBeTruthy();
    act(() => { jest.advanceTimersByTime(4800); });
    expect(screen.getByText('maintenance.howto.frame2')).toBeTruthy();
    act(() => { jest.advanceTimersByTime(5200); });
    expect(screen.getByText('maintenance.howto.frame3')).toBeTruthy();
    expect(screen.queryByLabelText('maintenance.howto.frameN {"n":4}')).toBeNull();
    act(() => { jest.advanceTimersByTime(6000); });
    expect(screen.getByText('maintenance.howto.frame1')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('maintenance.howto.frameN {"n":2}'));
    expect(screen.getByText('maintenance.howto.frame2')).toBeTruthy();
  });

  it('shows the real cards: a done appointment becomes a Lash infill reminder', () => {
    render(<MaintenanceHowTo visible onClose={jest.fn()} P={P} S={S} t={t as never} />);
    // The copy of the screen is hidden from screen readers; the caption speaks for it.
    const hidden = { includeHiddenElements: true };
    expect(screen.queryByText('maintenance.howto.sample.lashes', hidden)).toBeNull();
    act(() => { jest.advanceTimersByTime(2100); });
    expect(screen.getByText('maintenance.howto.sample.lashes', hidden)).toBeTruthy();
    expect(screen.getByText('MAINTENANCE.SECTION.COMINGUP · 1', hidden)).toBeTruthy();
  });

  it('moves the reminder up to the big card once it is due', () => {
    render(<MaintenanceHowTo visible onClose={jest.fn()} P={P} S={S} t={t as never} />);
    fireEvent.press(screen.getByLabelText('maintenance.howto.frameN {"n":2}'));
    act(() => { jest.advanceTimersByTime(100); });
    // Nine days away: only in Coming up.
    const hidden = { includeHiddenElements: true };
    expect(screen.getAllByText('maintenance.howto.sample.lashes', hidden).length).toBe(1);
    act(() => { jest.advanceTimersByTime(1400); });
    // A week on it's due in two days: on the big card and under Needs attention.
    expect(screen.getAllByText('maintenance.howto.sample.lashes', hidden).length).toBe(2);
    expect(screen.getByText('MAINTENANCE.SECTION.ATTENTION · 1', hidden)).toBeTruthy();
  });
});

describe('Your look', () => {
  it('reads as two words and a sentence, not one word', () => {
    renderLanding({ styleVibe: ['Natural'], makeupFinish: ['Dewy'], hairType: ['4C'], styleOccasions: ['Everyday'] });
    expect(screen.getByText('NATURAL & DEWY')).toBeTruthy();
    expect(screen.getByText('4C hair and a dewy finish, for everyday.')).toBeTruthy();
  });

  it('opens Style & vibe from anywhere on the card, not just the title', () => {
    const onEditCategory = jest.fn();
    renderLanding({ styleVibe: ['Natural'], hairType: ['4C'], styleOccasions: ['Everyday'] }, [], { onEditCategory });
    fireEvent.press(screen.getByText('4C hair, for everyday.'));
    expect(onEditCategory).toHaveBeenCalledWith('general');
  });
});

describe('Maintenance look cards', () => {
  it('separates saved services from ideas and expands the profile details', () => {
    const profile = { ...EMPTY_BEAUTY_DATA, hairType: ['Straight'], nailColours: ['Milky white'], styleAesthetics: ['Soft glam'] };
    const items = [item({}), item({ paused: true, title: 'Paused reminder', typeKey: 'facial' })];
    const suggestions = buildMaintenanceSuggestions(profile, EMPTY_SETUP_ANSWERS, items, new Date());
    render(<YourLook profile={profile} items={items} suggestions={suggestions} />);
    expect(screen.getByText('Soft glam')).toBeTruthy();
    expect(screen.getByText('Milky white')).toBeTruthy();
    expect(screen.getByText(/schedule · Lash infill/)).toBeTruthy();
    expect(screen.getByText(/s3.title · Wash and blow-dry/)).toBeTruthy();
    expect(screen.queryByText(/Paused reminder/)).toBeNull();
    fireEvent.press(screen.getByText('beautyProfile.hello.seeAll'));
    expect(screen.getByText('maintenance.ctx.showLess')).toBeTruthy();
  });

  it('does not invent a look for an empty profile', () => {
    render(<YourLook profile={EMPTY_BEAUTY_DATA} items={[]} suggestions={[]} />);
    expect(screen.queryByText('beautyProfile.hello.look')).toBeNull();
  });
});
