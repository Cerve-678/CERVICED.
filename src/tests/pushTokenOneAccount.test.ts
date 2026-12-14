// A phone's push token belongs to one account at a time. The app writes it only
// through claim_push_token, which also clears it from every other account
// (20261214120000_push_token_one_account.sql). A plain update of the signed-in
// user's row left any account this phone was signed into before still pointing
// at it, so that account's notifications came to this phone.
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const mockMaybeSingle = jest.fn();
const mockRpc = jest.fn();
const mockUpdate = jest.fn();

jest.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => mockMaybeSingle() }) }),
      update: (...args: unknown[]) => mockUpdate(...args),
    }),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
  clearCachedReads: jest.fn(),
  createDetachedAuthClient: jest.fn(),
}));

import { setPushTokenIfChanged } from '../services/database/account';

const TOKEN = 'ExponentPushToken[phone-one]';

describe('setPushTokenIfChanged', () => {
  beforeEach(() => {
    mockMaybeSingle.mockReset();
    mockRpc.mockReset();
    mockUpdate.mockReset();
  });

  it('claims a new token through claim_push_token, never a plain row update', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { push_token: null }, error: null });
    mockRpc.mockResolvedValue({ data: true, error: null });

    await expect(setPushTokenIfChanged('user-1', TOKEN)).resolves.toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('claim_push_token', { p_token: TOKEN });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('skips the write when this account already holds the token', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { push_token: TOKEN }, error: null });

    await expect(setPushTokenIfChanged('user-1', TOKEN)).resolves.toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('releases the token at sign-out with no token argument', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { push_token: TOKEN }, error: null });
    mockRpc.mockResolvedValue({ data: true, error: null });

    await expect(setPushTokenIfChanged('user-1', null)).resolves.toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('claim_push_token', {});
  });

  it('skips the release when there is nothing to release', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { push_token: null }, error: null });

    await expect(setPushTokenIfChanged('user-1', null)).resolves.toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('reports no write when the database changed nothing', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { push_token: null }, error: null });
    mockRpc.mockResolvedValue({ data: false, error: null });

    await expect(setPushTokenIfChanged('user-1', TOKEN)).resolves.toBe(false);
  });

  it('throws when the read fails', async () => {
    const failure = { message: 'read failed' };
    mockMaybeSingle.mockResolvedValue({ data: null, error: failure });

    await expect(setPushTokenIfChanged('user-1', TOKEN)).rejects.toBe(failure);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('throws when the claim fails', async () => {
    const failure = { message: 'claim failed' };
    mockMaybeSingle.mockResolvedValue({ data: { push_token: null }, error: null });
    mockRpc.mockResolvedValue({ data: null, error: failure });

    await expect(setPushTokenIfChanged('user-1', TOKEN)).rejects.toBe(failure);
  });
});

describe('nothing else writes users.push_token directly', () => {
  const srcRoot = join(__dirname, '..');

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap(name => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return name === 'tests' ? [] : sourceFiles(path);
      return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
  }

  it('has no app code updating push_token outside claim_push_token', () => {
    const writers = sourceFiles(srcRoot).filter(file =>
      /update\(\s*\{[^}]*push_token/.test(readFileSync(file, 'utf8')),
    );
    expect(writers).toEqual([]);
  });
});
