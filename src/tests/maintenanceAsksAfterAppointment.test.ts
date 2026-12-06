import fs from 'fs';
import path from 'path';

/**
 * A completed booking asks "want us to remember when it's next due?" instead
 * of becoming a reminder on its own (owner, 2026-12-06). The SQL can't run
 * here, so this pins the parts that decide it.
 */
const sql = fs.readFileSync(
  path.join(__dirname, '..', '..', 'supabase', 'migrations', '20261206120000_maintenance_asks_after_appointment.sql'),
  'utf8',
);
const fn = (name: string): string => {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  expect(start).toBeGreaterThan(-1);
  return sql.slice(start, sql.indexOf('$function$;', start));
};

describe('maintenance asks after an appointment', () => {
  it('guards every function it redefines against a newer live body', () => {
    for (const name of [
      'handle_booking_completed_maintenance', 'process_maintenance_reminders',
      'maintenance_notification_copy', 'process_rebooking_nudges', 'maintenance_items_before_update',
    ]) {
      expect(sql).toContain(`'${name}',`);
      fn(name);
    }
    expect(sql).toContain("RAISE EXCEPTION 'public.%() changed live");
  });

  it('writes a new booking-made item as waiting, and keeps one she said yes to as hers', () => {
    const body = fn('handle_booking_completed_maintenance');
    expect(body).toMatch(/v_source, v_learned_days, v_learned_from, now\(\)\)/);
    expect(body).toContain('pending_since     = CASE WHEN public.maintenance_items.pending_since IS NOT NULL');
    expect(body).toContain('THEN now() ELSE NULL END');
  });

  it('never pushes a waiting item as due, and removes it unanswered after two weeks', () => {
    const body = fn('process_maintenance_reminders');
    expect(body).toContain('AND i.pending_since IS NULL\n       AND i.due_on <= CURRENT_DATE');
    expect(body).toContain("pending_since < now() - INTERVAL '14 days'");
  });

  it('asks the morning after, once, opted-in clients only, one push per client', () => {
    const body = fn('process_maintenance_reminders');
    expect(body).toContain('i.pending_since::date < CURRENT_DATE');
    expect(body).toContain('i.ask_pushed_on IS NULL');
    expect(body).toContain('GROUP BY i.user_id');
    expect(body).toContain("'kind', 'maintenance_ask', 'maintenance_item_id', a.first_id");
    const ask = body.slice(body.indexOf('FOR a IN'), body.indexOf('END LOOP;'));
    expect(ask).toContain("COALESCE(u.notification_preferences->>'maintenanceReminders', 'false') = 'true'");
  });

  it('keeps the provider nudge going while an ask is unanswered', () => {
    expect(fn('process_rebooking_nudges')).toContain('AND mi.pending_since IS NULL');
  });

  it('lets a client clear pending_since (her yes) but never set it', () => {
    const body = fn('maintenance_items_before_update');
    expect(body).toContain("IF current_user = 'authenticated'");
    expect(body).toContain('NEW.pending_since := OLD.pending_since;');
    expect(sql).toContain('GRANT UPDATE (pending_since) ON public.maintenance_items TO authenticated;');
  });

  it('has the agreed wording', () => {
    const copy = fn('maintenance_notification_copy');
    expect(copy).toContain("'After your appointment', 'Want us to remember when your {item} is next due?'");
    expect(copy).toContain("'After your appointments', 'Want us to remember when your last appointments are next due?'");
  });
});
