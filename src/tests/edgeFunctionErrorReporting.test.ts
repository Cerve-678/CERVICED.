import fs from 'fs';
import path from 'path';
import {
  flushReports,
  reportError,
  setFailureReporter,
} from '../../supabase/functions/_shared/reportError';
import { describeFailure, scrubEvent, scrubPii } from '../../supabase/functions/_shared/scrubPii';

const functionsRoot = path.join(__dirname, '..', '..', 'supabase', 'functions');

function functionNames(): string[] {
  return fs
    .readdirSync(functionsRoot, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name !== '_shared')
    .filter(entry => fs.existsSync(path.join(functionsRoot, entry.name, 'index.ts')))
    .map(entry => entry.name);
}

function allFunctionSource(): { file: string; source: string }[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) files.push(full);
    }
  };
  walk(functionsRoot);
  return files.map(file => ({ file: path.relative(functionsRoot, file), source: fs.readFileSync(file, 'utf8') }));
}

describe('edge function error reporting: every function is wired', () => {
  it('finds the functions', () => {
    expect(functionNames().length).toBeGreaterThan(30);
  });

  it.each(functionNames())('%s serves through serveWithReporting under its own name', name => {
    const source = fs.readFileSync(path.join(functionsRoot, name, 'index.ts'), 'utf8');
    expect(source).toContain(`serveWithReporting('${name}',`);
    expect(source).not.toMatch(/\bDeno\.serve\(/);
    expect(source).not.toMatch(/std@[^'"]*\/http\/server\.ts/);
  });

  it('reports failures through reportError, never a bare console.error', () => {
    const allowed = new Set(['_shared/reportError.ts', '_shared/serveWithReporting.ts']);
    const offenders = allFunctionSource()
      .filter(({ file, source }) => !allowed.has(file) && /\bconsole\.error\(/.test(source))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it('only serveWithReporting imports the Sentry SDK, so Jest-loaded helpers never do', () => {
    const importers = allFunctionSource()
      .filter(({ source }) => /@sentry\//.test(source))
      .map(({ file }) => file);
    expect(importers).toEqual(['_shared/serveWithReporting.ts']);
  });

  it('starts Sentry without client reports, whose timer Supabase rejects (TypeError: expected f64)', () => {
    const source = fs.readFileSync(path.join(functionsRoot, '_shared', 'serveWithReporting.ts'), 'utf8');
    expect(source).toMatch(/sendClientReports:\s*false/);
    expect(source).toMatch(/defaultIntegrations:\s*false/);
  });
});

describe('reportError', () => {
  let consoleError: jest.SpyInstance;
  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    setFailureReporter(null, null);
    consoleError.mockRestore();
  });

  it('writes the same log line console.error did, with or without a detail', () => {
    const err = new Error('boom');
    reportError('[booking-fee] fatal');
    reportError('[booking-fee] could not record fee', err);
    expect(consoleError).toHaveBeenNthCalledWith(1, '[booking-fee] fatal');
    expect(consoleError).toHaveBeenNthCalledWith(2, '[booking-fee] could not record fee', err);
  });

  it('hands the failure to the wired reporter and flushes only when something was reported', async () => {
    const report = jest.fn();
    const flush = jest.fn(async () => true);
    setFailureReporter(report, flush);

    await flushReports();
    expect(flush).not.toHaveBeenCalled();

    const detail = { message: 'duplicate key', code: '23505' };
    reportError('[settleCheckout] could not record', detail);
    expect(report).toHaveBeenCalledWith('[settleCheckout] could not record', detail);
    await flushReports();
    expect(flush).toHaveBeenCalledTimes(1);
    await flushReports();
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('never throws when the reporter or the flush fails', async () => {
    setFailureReporter(
      () => {
        throw new Error('sentry down');
      },
      async () => {
        throw new Error('flush down');
      },
    );
    expect(() => reportError('[x] failed')).not.toThrow();
    setFailureReporter(() => {}, async () => {
      throw new Error('flush down');
    });
    reportError('[x] failed again');
    await expect(flushReports()).resolves.toBeUndefined();
  });
});

describe('scrubPii: nothing that identifies a person leaves for Sentry', () => {
  it('removes email addresses, including ones Resend echoes back', () => {
    expect(scrubPii('Invalid `to` field: jo.bloggs+test@example.co.uk')).toBe('Invalid `to` field: [email]');
  });

  it('removes UK phone numbers in the usual spellings', () => {
    expect(scrubPii('call 07700 900123 or +44 7700 900123 or 020 7946 0958 or 07700900123')).toBe(
      'call [phone] or [phone] or [phone] or [phone]',
    );
  });

  it('removes the address lookup key, as a bare key or in a URL', () => {
    expect(scrubPii('key ak_abc123XYZ failed')).toBe('key [secret] failed');
    expect(scrubPii('https://api.ideal-postcodes.co.uk/v1/x?api_key=abc123&query=1')).toBe(
      'https://api.ideal-postcodes.co.uk/v1/x?[secret]&query=1',
    );
  });

  it('removes full UK postcodes', () => {
    expect(scrubPii('at SW1A 1AA and M1 1AE, or EC1A1BB')).toBe('at [postcode] and [postcode], or [postcode]');
  });

  it('removes Expo push tokens', () => {
    expect(scrubPii('"ExponentPushToken[xxxxABCD123]" is not a registered push notification recipient')).toBe(
      '"[push token]" is not a registered push notification recipient',
    );
  });

  it('removes international numbers written with a + prefix', () => {
    expect(scrubPii('call +33 6 12 34 56 78 or +1 415 555 0100')).toBe('call [phone] or [phone]');
  });

  it('removes secrets if an error ever quotes one', () => {
    expect(
      scrubPii(
        'Invalid API Key provided: sk_live_****abcd; rk_test_51Abc; whsec_abc123; Authorization: Bearer abc.def; key eyJhbGciOi.eyJyb2xlIjoi.c2lnbmF0dXJl',
      ),
    ).toBe('Invalid API Key provided: [secret]; [secret]; [secret]; Authorization: [secret] key [secret]');
  });

  it('keeps the ids support needs to find the booking', () => {
    const text =
      'could not record fee 01234567-8901-4234-8567-890123456789 for pi_3QxAB12CD4eFGH5 (re_1PqR2sT3uV) at 2026-12-07T10:00:00Z, £1234';
    expect(scrubPii(text)).toBe(text);
  });
});

describe('scrubEvent', () => {
  it('scrubs messages, exception values and extras, and drops request, user and breadcrumbs', () => {
    const event = scrubEvent({
      message: 'for jo@example.com',
      exception: { values: [{ type: 'Error', value: 'Resend said jo@example.com is invalid' }] },
      extra: { where: '[support] for 07700 900123', nested: { postcode: 'SW1A 1AA', status: 500 } },
      request: { url: 'https://x' },
      user: { id: 'u' },
      breadcrumbs: [{ message: 'earlier request' }],
      tags: { function: 'booking-fee' },
    });
    expect(event).toEqual({
      message: 'for [email]',
      exception: { values: [{ type: 'Error', value: 'Resend said [email] is invalid' }] },
      extra: { where: '[support] for [phone]', nested: { postcode: '[postcode]', status: 500 } },
      tags: { function: 'booking-fee' },
    });
  });
});

describe('describeFailure', () => {
  it('reads Errors, Postgres errors, strings and anything else', () => {
    expect(describeFailure(new Error('boom'))).toBe('boom');
    expect(describeFailure({ message: 'duplicate key', code: '23505' })).toBe('duplicate key (23505)');
    expect(describeFailure('plain')).toBe('plain');
    expect(describeFailure({ status: 429 })).toBe('{"status":429}');
    expect(describeFailure(undefined)).toBe('undefined');
  });
});
