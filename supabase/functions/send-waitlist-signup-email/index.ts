// supabase/functions/send-waitlist-signup-email/index.ts
// Emails support@cerviced.co about each new waitlist sign-up on cerviced.co.
//
// The website saves a sign-up straight into public.waitlist_signups. The
// AFTER INSERT trigger queue_waitlist_signup_email then posts the new row's
// id here with the vault service key, the same way booking emails are queued.
// So the email follows from the saved row, never from anything the browser
// says, and only the database can call this.
//
// The row is the record; this email is only a heads-up about it. A failed
// send is logged, never retried, and never touches the sign-up.
//
// The website inserts with the public anon key and has no rate limit of its
// own, so this stops emailing after OVERALL_MAX sign-ups in an hour. The
// sign-ups are all still saved; only the emails stop.
import { createClient } from 'npm:@supabase/supabase-js@2.100.0';
import { isServiceRoleRequest } from '../_shared/serviceAuth.ts';
import { sendSupportAlert } from '../_shared/supportAlert.ts';
import { waitlistSignupEmail } from '../_shared/emailTemplates.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';

const OVERALL_MAX = 30;
const WINDOW_MS = 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** One line of plain text: these are typed by the public and one goes in a subject. */
function oneLine(value: string | null | undefined): string | null {
  // deno-lint-ignore no-control-regex
  const v = (value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  return v || null;
}

serveWithReporting('send-waitlist-signup-email', async (req) => {
  if (req.method !== 'POST') return json({ error: 'Not allowed.' }, 405);
  if (!(await isServiceRoleRequest(req.headers.get('Authorization')))) {
    return json({ error: 'Not allowed.' }, 403);
  }

  try {
    const body = await req.json().catch(() => null);
    const signupId = typeof body?.signupId === 'string' && UUID.test(body.signupId) ? body.signupId : null;
    if (!signupId) return json({ error: 'Unknown sign-up.' }, 400);

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const [{ data: signup, error: signupError }, { count, error: countError }] = await Promise.all([
      supabase
        .from('waitlist_signups')
        .select('role, email, postcode_area, business_name, services, current_tool, books_most, created_at')
        .eq('id', signupId)
        .maybeSingle(),
      supabase.from('waitlist_signups').select('id', { count: 'exact', head: true }).gte('created_at', since),
    ]);
    if (signupError) throw signupError;
    if (countError) throw countError;
    if (!signup) return json({ error: 'Unknown sign-up.' }, 404);

    if ((count ?? 0) > OVERALL_MAX) {
      // Public sign-up: a log line, not a report, so a flood can't fill Sentry.
      console.warn(`[waitlist-email] ${count} sign-ups in the last hour; not emailing ${signupId}`);
      return json({ sent: false, reason: 'hourly limit' });
    }

    const email = oneLine(signup.email) ?? '';
    const mail = waitlistSignupEmail({
      role: signup.role === 'provider' ? 'provider' : 'client',
      email,
      postcodeArea: oneLine(signup.postcode_area) ?? '',
      businessName: oneLine(signup.business_name),
      services: oneLine(signup.services),
      currentTool: oneLine(signup.current_tool),
      booksMost: oneLine(signup.books_most),
      joinedAt: signup.created_at,
    });

    const sent = await sendSupportAlert({ ...mail, replyTo: email || undefined }, 'waitlist-email');
    return json({ sent });
  } catch (error) {
    reportError('[waitlist-email] failed:', error);
    return json({ error: 'Something went wrong.' }, 500);
  }
});
