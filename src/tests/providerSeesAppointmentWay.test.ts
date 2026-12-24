// The provider sees a client's "Your appointment, your way" answers on the
// booking page and in My Clientele, through the same gated read functions as
// the rest of the Beauty Profile, and always after the health alerts.
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..', '..');
const read = (...p: string[]) => fs.readFileSync(path.join(root, ...p), 'utf8');
const sql = read('supabase', 'migrations', '20261224160000_provider_sees_appointment_way.sql');
const details = read('src', 'features', 'beauty-profile', 'ClientBeautyProfileDetails.tsx');
const service = read('src', 'services', 'database', 'beautyProfile.ts');

const FNS = ['get_client_beauty_profile_for_booking', 'get_client_beauty_profile_for_provider'];

describe('provider sees the appointment answers', () => {
  it.each(FNS)('%s returns the four answers, ungated by category', fn => {
    const start = sql.indexOf(`CREATE FUNCTION public.${fn}(`);
    const end = sql.indexOf('$function$;', start);
    const body = sql.slice(start, end);
    expect(body).toContain('appointment_listening text[], appointment_drink text[], appointment_snack text[], appointment_chat text)');
    expect(body).toContain('u.appointment_listening,\n         u.appointment_drink,\n         u.appointment_snack,\n         u.appointment_chat\n');
    expect(body).not.toMatch(/'appointment_\w+' = ANY \(f\)/);
  });

  it.each(FNS)('%s keeps the accepted-booking gate and its grants', fn => {
    const start = sql.indexOf(`CREATE FUNCTION public.${fn}(`);
    const body = sql.slice(start, sql.indexOf('$function$;', start));
    expect(body).toContain("AND b.status IN ('confirmed', 'in_progress', 'completed')");
    expect(body).toContain('AND p.user_id = auth.uid()');
    expect(body).toContain('STABLE SECURITY DEFINER');
    expect(sql).toContain(`REVOKE ALL ON FUNCTION public.${fn}(uuid) FROM PUBLIC, anon;`);
    expect(sql).toContain(`GRANT EXECUTE ON FUNCTION public.${fn}(uuid) TO authenticated, service_role;`);
    expect(sql).toMatch(new RegExp(`md5\\(pg_get_functiondef\\('public\\.${fn}\\(uuid\\)'::regprocedure\\)\\)`));
  });

  it('maps the answers, treating missing ones as unanswered', () => {
    expect(service).toContain('appointmentListening: d.appointment_listening ?? [],');
    expect(service).toContain('appointmentChat: d.appointment_chat ?? null,');
  });

  it('shows them after the health alerts, so allergies sit above any snack', () => {
    const alerts = details.indexOf("catLabel('Health & Alerts')");
    const before = details.indexOf('Before ${firstName} arrives');
    expect(alerts).toBeGreaterThan(-1);
    expect(before).toBeGreaterThan(alerts);
    expect(details).toContain("'Before they arrive'");
  });
});
