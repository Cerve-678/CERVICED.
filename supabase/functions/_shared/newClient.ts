// The client details a provider types into Add booking for someone who isn't
// on CERVICED yet, checked the way the website checks its own sign-up
// (validateEmail / validatePhone in src/utils/validation.ts). Used by
// provider-add-client-booking; plain TypeScript so jest can test it.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Mirrors validatePhone in src/utils/validation.ts.
const PHONE_RE = /^\+?[\d\s\-()]{10,}$/;

export interface NewClient {
  name: string;
  email: string;
  phone: string;
}

/** The typed details, cleaned, or the reason they can't be used. */
export function cleanNewClient(raw: unknown): NewClient | string {
  const input = (raw ?? {}) as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  if (!name) return 'Add the client’s name.';
  if (name.length > 100) return 'That name is too long.';
  if (!EMAIL_RE.test(email) || email.length > 254) return 'Enter a valid email for the client.';
  if (phone.replace(/[\s\-()+]/g, '').length < 10 || !PHONE_RE.test(phone)) {
    return 'Enter a valid mobile number for the client.';
  }
  return { name, email, phone };
}
