import { readFileSync } from 'node:fs';
import path from 'node:path';

const migration = readFileSync(
  path.join(__dirname, '..', '..', 'supabase', 'migrations', '20261207130000_client_bookings_agreed_policy.sql'),
  'utf8',
);

describe("a client's own booking carries the policy they agreed to", () => {
  it('adds the four agreed-policy columns to client_bookings', () => {
    for (const column of ['b.policy_snapshot', 'b.policy_accepted_at', 'b.is_emergency_request', 'b.emergency_ack_at']) {
      expect(migration).toContain(column);
    }
  });

  it('keeps the view security-invoker and its address release untouched', () => {
    expect(migration).toContain('CREATE OR REPLACE VIEW public.client_bookings\nWITH (security_invoker = true) AS');
    expect(migration).toContain('venue.address AS provider_address_snapshot');
    expect(migration).toContain('ca.address AS client_address');
    expect(migration).toContain('LEFT JOIN LATERAL client_booking_venue(b.id) venue(address, directions, coordinates) ON true');
    expect(migration).toContain("WHERE b.status <> 'on_hold'::text;");
  });

  it('refuses to run over a view that changed live, and records itself in one transaction', () => {
    expect(migration).toMatch(/IF v_md5 IS DISTINCT FROM 'a64e91bb5aab153ef788b968c4067d65' THEN\s+RAISE EXCEPTION/);
    expect(migration.indexOf('\nBEGIN;')).toBeLessThan(migration.indexOf('\nCREATE OR REPLACE VIEW public.client_bookings'));
    expect(migration).toMatch(/VALUES \('20261207130000', 'client_bookings_agreed_policy'\)\s+ON CONFLICT \(version\) DO NOTHING;\s+COMMIT;\s*$/);
  });

  it('never exposes a private provider detail through the snapshot', () => {
    expect(migration).not.toMatch(/provider_private_details/);
  });
});
