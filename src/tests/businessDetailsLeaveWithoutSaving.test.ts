import fs from 'fs';
import path from 'path';
import { act, renderHook } from '@testing-library/react-native';

type PreventCallback = (options: { data: { action: { type: string } } }) => void;
const prevent: { on: boolean; callback: PreventCallback | null } = { on: false, callback: null };

jest.mock('@react-navigation/native', () => ({
  usePreventRemove: (on: boolean, callback: PreventCallback) => {
    prevent.on = on;
    prevent.callback = callback;
  },
}));

// eslint-disable-next-line import/first
import { useLeaveWithoutSaving } from '../features/business-details/useLeaveWithoutSaving';

/**
 * Leaving a Business Details screen (Business Info, Services & Pricing,
 * Policies, About You, Scheduling) with changes not saved asks first, by the
 * ✕, the swipe or Android's back alike (owner, 2026-12-31).
 */
describe('Business Details asks before leaving without saving', () => {
  const makeNavigation = () => ({ dispatch: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() });
  const backAction = { type: 'GO_BACK' };

  beforeEach(() => {
    prevent.on = false;
    prevent.callback = null;
  });

  it('lets them leave while nothing has changed, including while it is still loading', () => {
    const navigation = makeNavigation();
    const showConfirm = jest.fn();
    const { rerender } = renderHook(
      (props: { form: unknown; ready: boolean }) => useLeaveWithoutSaving({ navigation, showConfirm, ...props }),
      { initialProps: { form: { name: '' }, ready: false } },
    );
    expect(prevent.on).toBe(false);
    // The loaded values arrive with ready, and become the saved copy.
    rerender({ form: { name: 'Glo' }, ready: true });
    expect(prevent.on).toBe(false);
    expect(navigation.setOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
  });

  it('asks once something changes, holds the swipe, and stops asking when it is changed back', () => {
    const navigation = makeNavigation();
    const showConfirm = jest.fn();
    const { rerender } = renderHook(
      (props: { form: unknown }) => useLeaveWithoutSaving({ navigation, showConfirm, ready: true, ...props }),
      { initialProps: { form: { name: 'Glo' } } },
    );
    rerender({ form: { name: 'Glo Lashes' } });
    expect(prevent.on).toBe(true);
    expect(navigation.setOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });

    act(() => prevent.callback?.({ data: { action: backAction } }));
    expect(showConfirm).toHaveBeenCalledTimes(1);
    const [title, body, buttons] = showConfirm.mock.calls[0];
    expect(title).toBe('Leave without saving?');
    expect(body).toBe("The changes you've made here will be lost.");
    expect(buttons.map((b: { text: string }) => b.text)).toEqual(['Keep editing', 'Leave without saving']);
    expect(navigation.dispatch).not.toHaveBeenCalled();

    // Leave goes ahead with the very back they asked for.
    act(() => buttons[1].onPress());
    expect(navigation.dispatch).toHaveBeenCalledWith(backAction);

    rerender({ form: { name: 'Glo' } });
    expect(prevent.on).toBe(false);
  });

  it('does not ask after a save', () => {
    const navigation = makeNavigation();
    const showConfirm = jest.fn();
    const { result, rerender } = renderHook(
      (props: { form: unknown }) => useLeaveWithoutSaving({ navigation, showConfirm, ready: true, ...props }),
      { initialProps: { form: { name: 'Glo' } } },
    );
    rerender({ form: { name: 'Glo Lashes' } });
    act(() => result.current.leaveAfterSave());
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    act(() => prevent.callback?.({ data: { action: backAction } }));
    expect(showConfirm).not.toHaveBeenCalled();
    expect(navigation.dispatch).toHaveBeenCalledWith(backAction);
  });

  it.each([
    'BusinessInfoScreen',
    'ServicesPricingScreen',
    'PoliciesScreen',
    'AboutYouScreen',
    'SchedulingScreen',
  ])('%s asks before leaving, and leaves without asking after a save', name => {
    const screen = fs.readFileSync(path.join(__dirname, '..', 'screens', 'provider', `${name}.tsx`), 'utf8');
    expect(screen).toContain('useLeaveWithoutSaving({');
    expect(screen).toContain('ready: !loading,');
    expect(screen).toContain('leaveAfterSave();');
    expect(screen).toContain('<DialogHost />');
  });
});
