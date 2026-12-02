import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { GoTrueClient } from '@supabase/auth-js';

// Face ID sign-in used to fail every time after a log out: signing out ended
// the session on the server, which killed the refresh token saved behind
// Face ID, and the Face ID sign-in itself (a TOKEN_REFRESHED event) was
// ignored while signed out.

let mockListener: (event: AuthChangeEvent, session: Session | null) => Promise<void>;
const mockProfile = jest.fn();
const mockSignOut = jest.fn(async () => {});
// Like the real one: reads the session under the lock and saves it first.
const mockSignOutThisDevice = jest.fn(async (save: (token: string, userId: string) => Promise<void>) => {
  await save('latest', 'naomi');
});
const mockRefresh = jest.fn(async (_token: string) => {});
jest.mock('../services/databaseService', () => ({
  subscribeToAuthStateChanges: (listener: typeof mockListener) => {
    mockListener = listener;
    return jest.fn();
  },
  getUserProfileById: (...args: unknown[]) => mockProfile(...args),
  createSocialProfileIfMissing: jest.fn(),
  getProviderOwnershipForUserId: jest.fn().mockResolvedValue({ providerId: null, bookingMode: null }),
  setAuthAutoRefresh: jest.fn(),
  signOutCurrentSession: () => mockSignOut(),
  signOutOnThisDeviceOnly: (save: (token: string, userId: string) => Promise<void>) => mockSignOutThisDevice(save),
  refreshAuthSession: (token: string) => mockRefresh(token),
}));
jest.mock('../services/pushNotificationService', () => ({
  registerForPushNotifications: jest.fn().mockResolvedValue(null),
  unregisterPushToken: jest.fn().mockResolvedValue(undefined),
  startExpoGoNotificationBridge: () => () => {},
}));
// Which account Face ID is on for, or null when it's off.
const mockFaceIdOwner = { value: null as string | null };
const mockSaveSignIn = jest.fn(async (_token: string, _userId: string) => {});
jest.mock('../services/biometricService', () => ({
  saveBiometricSignIn: (token: string, userId: string) => mockSaveSignIn(token, userId),
  isBiometricEnabledFor: jest.fn(async (userId: string) => mockFaceIdOwner.value === userId),
  disableBiometric: jest.fn(async () => {}),
}));
jest.mock('../navigation/modeController', () => ({ registerModeSetter: jest.fn(), resolveModeChange: jest.fn() }));
jest.mock('../utils/logger', () => ({ logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() } }));
jest.mock('../services/authProfileSnapshot', () => ({
  readAuthProfileSnapshot: jest.fn(async () => null),
  saveAuthProfileSnapshot: jest.fn(async () => {}),
  clearAuthProfileSnapshot: jest.fn(async () => {}),
}));

import { AuthProvider, useAuth } from '../contexts/AuthContext';

const session = (id: string, refreshToken: string) => ({
  refresh_token: refreshToken,
  user: { id, email: `${id}@example.com`, email_confirmed_at: '2026-01-01', user_metadata: {} },
}) as Session;
const profile = (id: string) => ({ id, name: id, role: 'user', has_client_profile: true });
const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;

beforeEach(() => {
  jest.clearAllMocks();
  mockFaceIdOwner.value = null;
  mockSaveSignIn.mockImplementation(async () => {});
  mockProfile.mockImplementation(async (id: string) => profile(id));
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('a Face ID sign-in from the login screen signs the user in', async () => {
  // refreshSession reports the new session as TOKEN_REFRESHED before it returns.
  mockRefresh.mockImplementation(async () => { await mockListener('TOKEN_REFRESHED', session('naomi', 'rotated-token')); });
  const { result } = renderHook(useAuth, { wrapper });
  await act(async () => { await mockListener('INITIAL_SESSION', null); });
  expect(result.current.isLoggedIn).toBe(false);

  await act(async () => { await result.current.signInWithFaceIdToken('saved-token'); });
  expect(mockRefresh).toHaveBeenCalledWith('saved-token');
  expect(mockProfile).toHaveBeenCalledWith('naomi');
  expect(result.current.isLoggedIn).toBe(true);
});

test('a token refresh that lands after logging out does not sign the user back in', async () => {
  const { result } = renderHook(useAuth, { wrapper });
  await act(async () => { await mockListener('INITIAL_SESSION', session('naomi', 't1')); });
  await act(async () => { await result.current.logout(); });
  await act(async () => { await mockListener('SIGNED_OUT', null); });
  mockProfile.mockClear();

  await act(async () => { await mockListener('TOKEN_REFRESHED', session('naomi', 't2')); });
  expect(mockProfile).not.toHaveBeenCalled();
  expect(result.current.isLoggedIn).toBe(false);
});

test('an ordinary token refresh while signed in does not load the profile again', async () => {
  const { result } = renderHook(useAuth, { wrapper });
  await act(async () => { await mockListener('INITIAL_SESSION', session('naomi', 't1')); });
  expect(result.current.isLoggedIn).toBe(true);
  mockProfile.mockClear();

  await act(async () => { await mockListener('TOKEN_REFRESHED', session('naomi', 't2')); });
  expect(mockProfile).not.toHaveBeenCalled();
  // Saved at log out instead, under the lock.
  expect(mockSaveSignIn).not.toHaveBeenCalled();
});

test('with Face ID on, log out signs out this phone only and saves the latest token', async () => {
  mockFaceIdOwner.value = 'naomi';
  const { result } = renderHook(useAuth, { wrapper });
  await act(async () => { await mockListener('INITIAL_SESSION', session('naomi', 'latest')); });

  await act(async () => { await result.current.logout(); });
  expect(mockSaveSignIn).toHaveBeenCalledWith('latest', 'naomi');
  expect(mockSignOutThisDevice).toHaveBeenCalledTimes(1);
  expect(mockSignOut).not.toHaveBeenCalled();
  expect(result.current.isLoggedIn).toBe(false);
});

test('with Face ID off, log out still ends the session on the server', async () => {
  const { result } = renderHook(useAuth, { wrapper });
  await act(async () => { await mockListener('INITIAL_SESSION', session('naomi', 'latest')); });

  await act(async () => { await result.current.logout(); });
  expect(mockSignOut).toHaveBeenCalledTimes(1);
  expect(mockSignOutThisDevice).not.toHaveBeenCalled();
});

test('when Face ID belongs to another account, log out ends this one on the server', async () => {
  mockFaceIdOwner.value = 'someone-else';
  const { result } = renderHook(useAuth, { wrapper });
  await act(async () => { await mockListener('INITIAL_SESSION', session('naomi', 'latest')); });

  await act(async () => { await result.current.logout(); });
  expect(mockSignOut).toHaveBeenCalledTimes(1);
  expect(mockSignOutThisDevice).not.toHaveBeenCalled();
});

test('if the token cannot be saved, log out ends the session on the server instead of orphaning it', async () => {
  mockFaceIdOwner.value = 'naomi';
  mockSaveSignIn.mockRejectedValue(new Error('keychain unavailable'));
  const { result } = renderHook(useAuth, { wrapper });
  await act(async () => { await mockListener('INITIAL_SESSION', session('naomi', 'latest')); });

  await act(async () => { await result.current.logout(); });
  expect(mockSignOut).toHaveBeenCalledTimes(1);
});

test('auth-js still has the locked, local-only session clear that signOutOnThisDeviceOnly relies on', () => {
  // If an auth-js upgrade removes it, log out falls back to a full sign-out
  // and Face ID breaks after every log out again.
  const proto = GoTrueClient.prototype as unknown as { _removeSession?: unknown; _acquireLock?: unknown; _useSession?: unknown };
  expect(typeof proto._removeSession).toBe('function');
  expect(typeof proto._acquireLock).toBe('function');
  expect(typeof proto._useSession).toBe('function');
});
