import {
  LAST_SHOWN_MAX_AGE_MS,
  forgetLastShown,
  peekLastShown,
  rememberLastShown,
} from '../stores/lastShown';
import * as fs from 'fs';
import * as path from 'path';

const read = (rel: string) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('lastShown', () => {
  beforeEach(() => forgetLastShown());

  it('hands a screen back what it showed last time', () => {
    rememberLastShown('savedProviders', 'user-a', ['Studio Noor'], 1_000);
    expect(peekLastShown('savedProviders', 'user-a', 2_000)).toEqual(['Studio Noor']);
  });

  it("never hands one account's list to another", () => {
    rememberLastShown('clientConversations', 'user-a', ['a chat'], 1_000);
    expect(peekLastShown('clientConversations', 'user-b', 2_000)).toBeUndefined();
  });

  it('shows nothing to nobody signed in', () => {
    rememberLastShown('providerInbox', undefined, ['x'], 1_000);
    expect(peekLastShown('providerInbox', undefined, 2_000)).toBeUndefined();
    expect(peekLastShown('providerInbox', null, 2_000)).toBeUndefined();
  });

  it('drops a list too old to be worth showing', () => {
    rememberLastShown('savedProviders', 'user-a', ['old'], 0);
    expect(peekLastShown('savedProviders', 'user-a', LAST_SHOWN_MAX_AGE_MS)).toEqual(['old']);
    expect(peekLastShown('savedProviders', 'user-a', LAST_SHOWN_MAX_AGE_MS + 1)).toBeUndefined();
  });

  it('keeps each screen separate', () => {
    rememberLastShown('savedProviders', 'user-a', ['saved'], 1_000);
    expect(peekLastShown('clientConversations', 'user-a', 2_000)).toBeUndefined();
  });

  it('forgets everything on log out', () => {
    rememberLastShown('savedProviders', 'user-a', ['saved'], 1_000);
    rememberLastShown('providerInbox', 'user-a', ['inbox'], 1_000);
    forgetLastShown();
    expect(peekLastShown('savedProviders', 'user-a', 2_000)).toBeUndefined();
    expect(peekLastShown('providerInbox', 'user-a', 2_000)).toBeUndefined();
  });

  it('is cleared on every way of signing out, not only the log out button', () => {
    const auth = read('contexts/AuthContext.tsx');
    // logout, SIGNED_OUT, no session at launch, an expired session, declined reactivation
    expect(auth.match(/forgetLastShown\(\)/g)?.length).toBeGreaterThanOrEqual(5);
  });

  it('is cleared by AuthContext.logout', () => {
    const auth = read('contexts/AuthContext.tsx');
    const logout = auth.slice(auth.indexOf('const logout = useCallback('));
    expect(logout.slice(0, 2_000)).toContain('forgetLastShown()');
  });

  it('stays in memory: nothing about it touches the phone’s storage', () => {
    const store = read('stores/lastShown.ts');
    expect(store).not.toMatch(/AsyncStorage|SecureStore|MMKV/);
  });

  it("isn't used for the points balance, which must never show an old figure", () => {
    expect(read('screens/client/PointsScreen.tsx')).not.toMatch(/from '[^']*stores\/lastShown'/);
  });
});
