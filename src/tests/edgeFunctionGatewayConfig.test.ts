import fs from 'fs';
import path from 'path';

// A function deployed without a [functions.<name>] entry gets the gateway's
// JWT check, so one that must be open to callers with no Supabase session
// (Stripe, email links, the website, Gmail's image proxy) has to say so in
// config.toml. Each of these checks its caller another way inside.
const OPEN_FUNCTIONS = [
  'confirm-email',
  'email-type',
  'manage-booking',
  'stripe-connect-return',
  'stripe-webhook',
];

const config = fs.readFileSync(path.join(__dirname, '..', '..', 'supabase', 'config.toml'), 'utf8');

function verifyJwtFor(name: string): string | undefined {
  const section = config.split(/^\[/m).find((block) => block.startsWith(`functions.${name}]`));
  return section?.match(/^verify_jwt\s*=\s*(true|false)/m)?.[1];
}

describe('edge functions open to callers without a session', () => {
  it.each(OPEN_FUNCTIONS)('%s is declared verify_jwt = false', (name) => {
    expect(verifyJwtFor(name)).toBe('false');
  });

  it('no other function is open', () => {
    const open = [...config.matchAll(/^\[functions\.([\w-]+)\]\s*\nverify_jwt\s*=\s*false/gm)].map((m) => m[1]).sort();
    expect(open).toEqual([...OPEN_FUNCTIONS].sort());
  });
});
