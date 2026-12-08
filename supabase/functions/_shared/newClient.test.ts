// Beside the module for the same reason as emailTemplates.test.ts: a Deno
// module, which jest picks up on its default testMatch.
import { cleanNewClient } from './newClient';

describe('cleanNewClient', () => {
  it('tidies what the provider typed', () => {
    expect(cleanNewClient({ name: '  Amara   Okafor ', email: ' Amara@Example.COM ', phone: ' 07700 900123 ' }))
      .toEqual({ name: 'Amara Okafor', email: 'amara@example.com', phone: '07700 900123' });
  });

  it.each([
    [{ email: 'a@b.co', phone: '07700900123' }, 'Add the client’s name.'],
    [{ name: 'Amara', email: 'not-an-email', phone: '07700900123' }, 'Enter a valid email for the client.'],
    [{ name: 'Amara', email: 'a@b.co', phone: '0770' }, 'Enter a valid mobile number for the client.'],
    [{ name: 'Amara', email: 'a@b.co', phone: '07700 9OO123' }, 'Enter a valid mobile number for the client.'],
    [{ name: 'x'.repeat(101), email: 'a@b.co', phone: '07700900123' }, 'That name is too long.'],
  ])('refuses %p', (input, reason) => {
    expect(cleanNewClient(input)).toBe(reason);
  });

  it('refuses anything that isn’t an object of strings', () => {
    expect(cleanNewClient(null)).toBe('Add the client’s name.');
    expect(cleanNewClient({ name: 7, email: [], phone: {} })).toBe('Add the client’s name.');
  });
});
