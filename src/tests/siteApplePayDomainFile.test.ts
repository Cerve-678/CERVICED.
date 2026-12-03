import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

// Apple Pay wouldn't stay switched on for www.cerviced.co in Stripe's Payment
// method domains: Apple checks this file, and the site build skipped every
// dot folder, so it was a 404.
describe('Apple Pay domain file on www.cerviced.co', () => {
  const root = join(__dirname, '..', '..');

  it("ships Stripe's domain association file", () => {
    const file = join(root, 'waitlist', '.well-known', 'apple-developer-merchantid-domain-association');
    expect(existsSync(file)).toBe(true);
    // Stripe's file is hex-encoded JSON that starts {"pspId":
    expect(readFileSync(file, 'utf8').startsWith('7B227073704964223A')).toBe(true);
  });

  it('copies .well-known into the site while other dot entries stay out', () => {
    const build = readFileSync(join(root, 'scripts', 'build-site.mjs'), 'utf8');
    expect(build).toContain("(entry.startsWith('.') && entry !== '.well-known')");
  });
});
