// supabase/functions/the-weekly/index.ts
// The Weekly, the once-a-week client email (LEGAL-COMPLIANCE-NOTES §35).
//
// For now it only sends a PREVIEW, and only to the admin who asks, at their
// own account address: the looks and new artists an admin picked for the week
// in Admin → The Weekly, plus that admin's own "you're due" and "free this
// week". Sending to clients is a later step, and waits on the Privacy Policy
// wording (the policy still says marketing goes only to people who agreed).
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  theWeeklyEmail,
  type TheWeeklyArtist,
  type TheWeeklyDue,
  type TheWeeklyFree,
  type TheWeeklyLook,
} from '../_shared/emailTemplates.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const FROM_EMAIL = 'CERVICED <noreply@cerviced.co>';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** "2027-01-04" → "4 jan". */
function dayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** A UK wall-clock timestamp ("2027-01-07T14:30:00") → "thu 2:30pm". */
function slotWords(wall: string): string {
  const [date, time] = wall.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const day = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${day} ${h12}${mm ? `:${String(mm).padStart(2, '0')}` : ''}${hh < 12 ? 'am' : 'pm'}`;
}

type PhotoRow = {
  id: string;
  image_url: string;
  caption: string | null;
  providers: { display_name: string; slug: string; has_gone_live: boolean; is_active: boolean | null } | null;
};

async function looksById(db: SupabaseClient, ids: string[]): Promise<Map<string, TheWeeklyLook>> {
  const out = new Map<string, TheWeeklyLook>();
  if (!ids.length) return out;
  const { data, error } = await db
    .from('portfolio_items')
    .select('id, image_url, caption, providers!inner(display_name, slug, has_gone_live, is_active)')
    .in('id', ids)
    // Live providers only: this goes to clients.
    .eq('providers.has_gone_live', true)
    .limit(ids.length);
  if (error) throw error;
  for (const row of (data ?? []) as unknown as PhotoRow[]) {
    if (!row.providers || row.providers.is_active === false) continue;
    out.set(row.id, {
      imageUrl: row.image_url,
      caption: row.caption,
      providerName: row.providers.display_name,
      slug: row.providers.slug,
    });
  }
  return out;
}

/** The reader's next due item, only if they have maintenance reminders on. */
async function dueFor(db: SupabaseClient, userId: string, prefs: Record<string, unknown> | null): Promise<TheWeeklyDue | null> {
  if (prefs?.maintenanceReminders !== true) return null;
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 21 * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await db
    .from('maintenance_items')
    .select('title, provider_name, due_on')
    .eq('user_id', userId)
    .eq('kind', 'service')
    .eq('paused', false)
    .gte('due_on', today)
    .lte('due_on', soon)
    .order('due_on', { ascending: true })
    .limit(1);
  if (error) throw error;
  const row = data?.[0];
  return row ? { title: row.title, providerName: row.provider_name, dueOn: dayMonth(row.due_on) } : null;
}

/** Up to three of the reader's own providers (ones they've booked) with free times this week. */
async function freeFor(db: SupabaseClient, userId: string): Promise<TheWeeklyFree[]> {
  const { data: booked, error } = await db
    .from('bookings')
    .select('provider_id')
    .eq('user_id', userId)
    .in('status', ['confirmed', 'completed'])
    .order('booking_date', { ascending: false })
    .limit(50);
  if (error) throw error;
  const providerIds = [...new Set((booked ?? []).map((b) => b.provider_id as string))].slice(0, 10);
  if (!providerIds.length) return [];

  const { data: providers, error: pErr } = await db
    .from('providers')
    .select('slug, display_name')
    .in('id', providerIds)
    .eq('has_gone_live', true)
    .eq('is_active', true)
    .limit(10);
  if (pErr) throw pErr;
  if (!providers?.length) return [];

  const { data: availability, error: aErr } = await db.rpc('get_providers_availability', {
    p_slugs: providers.map((p) => p.slug),
  });
  if (aErr) throw aErr;
  const nameOf = new Map(providers.map((p) => [p.slug as string, p.display_name as string]));
  return ((availability ?? []) as Array<{ slug: string; times_this_week: string[] | null }>)
    .filter((a) => a.times_this_week?.length && nameOf.has(a.slug))
    .slice(0, 3)
    .map((a) => ({
      providerName: nameOf.get(a.slug)!,
      slug: a.slug,
      times: (a.times_this_week ?? []).slice(0, 3).map(slotWords),
    }));
}

serveWithReporting('the-weekly', async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!jwt) return json({ error: 'Not signed in.' }, 401);

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: userData, error: userError } = await db.auth.getUser(jwt);
    const user = userData?.user;
    if (userError || !user) return json({ error: 'Not signed in.' }, 401);

    const { data: admin, error: adminError } = await db
      .from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
    if (adminError) throw adminError;
    if (!admin) return json({ error: 'Only CERVICED admins can do this.' }, 403);

    const body = await req.json().catch(() => ({}));
    if (body?.action !== 'preview') return json({ error: 'Unknown action.' }, 400);
    const week = String(body?.week ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return json({ error: 'Which week?' }, 400);

    const { data: issue, error: issueError } = await db
      .from('the_weekly_issues')
      .select('hero_item_id, look_item_ids, new_provider_ids')
      .eq('week_of', week)
      .maybeSingle();
    if (issueError) throw issueError;
    if (!issue?.hero_item_id) return json({ error: 'Pick the look of the week first.' }, 422);

    const lookIds: string[] = issue.look_item_ids ?? [];
    const newIds: string[] = issue.new_provider_ids ?? [];

    const [looks, newRows, account] = await Promise.all([
      looksById(db, [issue.hero_item_id, ...lookIds]),
      newIds.length
        ? db.from('providers')
            .select('id, display_name, slug, logo_url, location_text, is_active')
            .in('id', newIds)
            .eq('has_gone_live', true)
            .limit(newIds.length)
        : Promise.resolve({ data: [], error: null }),
      db.from('users').select('email, notification_preferences').eq('id', user.id).maybeSingle(),
    ]);
    if (newRows.error) throw newRows.error;
    if (account.error) throw account.error;

    const hero = looks.get(issue.hero_item_id);
    if (!hero) return json({ error: "The look of the week isn't on a live page any more. Pick another." }, 422);

    const prefs = (account.data?.notification_preferences ?? null) as Record<string, unknown> | null;
    const [due, free] = await Promise.all([dueFor(db, user.id, prefs), freeFor(db, user.id)]);

    const newArtists: TheWeeklyArtist[] = ((newRows.data ?? []) as Array<{
      id: string; display_name: string; slug: string; logo_url: string | null; location_text: string | null; is_active: boolean | null;
    }>)
      .filter((p) => p.is_active !== false)
      .sort((a, b) => newIds.indexOf(a.id) - newIds.indexOf(b.id))
      .map((p) => ({ name: p.display_name, slug: p.slug, logoUrl: p.logo_url, area: p.location_text }));

    const { subject, html } = theWeeklyEmail({
      dateLabel: dayMonth(week),
      hero,
      looks: lookIds.map((id) => looks.get(id)).filter((l): l is TheWeeklyLook => Boolean(l)),
      due,
      free,
      newArtists,
    });

    const to = account.data?.email || user.email;
    if (!to) return json({ error: 'No address on file for this account.' }, 422);

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM_EMAIL, to, subject: `[Preview] ${subject}`, html }),
    });
    if (!res.ok) {
      reportError(`[the-weekly] preview for ${user.id} failed: ${await res.text()}`);
      return json({ error: 'Send failed.' }, 502);
    }
    return json({ sent: true, to });
  } catch (error) {
    reportError(`[the-weekly] unhandled: ${error instanceof Error ? error.message : String(error)}`);
    return json({ error: 'Something went wrong.' }, 500);
  }
});
