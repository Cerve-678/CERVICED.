// supabase/functions/send-website-contact/index.ts
// Delivers the website's contact form (www.cerviced.co/contact) to the support
// inbox.
//
// The public counterpart of send-support-request. A website visitor has no
// account, so the page calls this with the app's public anon key (the same one
// the waitlist form uses), and nothing in the request is trusted:
//   * the recipient is hardcoded to support@cerviced.co. The visitor's address
//     is only ever the reply-to on a message to us, never a "to", so the form
//     can't be used to send cerviced.co mail to anyone else. For the same
//     reason the visitor gets no confirmation email; the page shows their
//     ticket number instead;
//   * everything is plain text, clipped, and escaped by the email template;
//   * a hidden field people never see (`website`) catches simple bots, which
//     are told it worked and stored nowhere;
//   * it's rate-limited per visitor (a salted hash of their IP, never the raw
//     IP), per email address, and overall, so a script can't flood the inbox.
//
// THE ROW IS THE RECORD; the email is a notification of it, as in
// send-support-request: the support_requests row (source = 'website') is
// written first, and the send outcome is written back to notified_at /
// notify_error.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { supportRequestEmail } from '../_shared/emailTemplates.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const FROM_EMAIL = 'CERVICED <noreply@cerviced.co>';
const SUPPORT_EMAIL = 'support@cerviced.co';

// Mirrors the <select id="topic"> in waitlist/contact/index.html. Anything else
// is rejected rather than passed into the email subject line.
const TOPICS = [
  'A booking',
  'Payments or refunds',
  'Joining as a provider',
  'My account',
  'Privacy or my data',
  'Something else',
];

const MAX_NAME = 120;
const MAX_EMAIL = 254;
const MAX_REFERENCE = 40;
const MAX_MESSAGE = 4000;

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const PER_SENDER_MAX = 4;
const PER_EMAIL_MAX = 4;
// Bounds what a flood from many addresses can cost before someone notices.
const OVERALL_MAX = 60;

// The site and its Vercel previews. Browsers send Origin on a cross-site POST,
// so this keeps other websites from embedding the form. It is not what stops
// a script (the rate limits are); it just isn't an open endpoint for the web.
const ALLOWED_ORIGINS = [
  /^https:\/\/(www\.)?cerviced\.co$/,
  /^https:\/\/cerviced[a-z0-9-]*\.vercel\.app$/,
  /^http:\/\/localhost(:\d+)?$/,
];

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin ?? 'https://www.cerviced.co',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  });
}

/** Trimmed, length-capped text, or '' for anything that isn't a string. */
function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** One line: no line breaks or control characters (it goes in a subject line). */
function oneLine(value: unknown, max: number): string {
  // deno-lint-ignore no-control-regex
  return clip(typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]+/g, ' ') : value, max);
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function senderKey(ip: string): Promise<string> {
  const bytes = new TextEncoder().encode(`website-contact|${SERVICE_ROLE_KEY}|${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

serveWithReporting('send-website-contact', async (req) => {
  const rawOrigin = req.headers.get('Origin');
  const origin = rawOrigin && ALLOWED_ORIGINS.some((re) => re.test(rawOrigin)) ? rawOrigin : null;

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(origin) });
  }
  if (req.method !== 'POST') return json({ error: 'Not allowed.' }, 405, origin);
  if (rawOrigin && !origin) return json({ error: 'Not allowed.' }, 403, origin);

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Please fill in the form.' }, 400, origin);

    // A bot fills in every field it finds. Tell it it worked; keep nothing.
    if (clip(body.website, 200)) return json({ saved: true }, 200, origin);

    const name = oneLine(body.name, MAX_NAME);
    const email = oneLine(body.email, MAX_EMAIL).toLowerCase();
    const topic = oneLine(body.topic, 60);
    const reference = oneLine(body.reference, MAX_REFERENCE);
    const message = clip(body.message, MAX_MESSAGE);

    if (!name) return json({ error: 'Add your name.' }, 400, origin);
    if (!EMAIL.test(email)) return json({ error: 'That email address doesn’t look right.' }, 400, origin);
    if (!TOPICS.includes(topic)) return json({ error: 'Choose what your message is about.' }, 400, origin);
    if (!message) return json({ error: 'Write your message.' }, 400, origin);

    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
      || req.headers.get('cf-connecting-ip')
      || 'unknown';
    const key = await senderKey(ip);

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, SERVICE_ROLE_KEY);

    const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
    const recent = () =>
      supabase
        .from('support_requests')
        .select('id', { count: 'exact', head: true })
        .eq('source', 'website')
        .gte('created_at', since);
    const [bySender, byEmail, overall] = await Promise.all([
      recent().eq('sender_key', key),
      recent().eq('reporter_email', email),
      recent(),
    ]);
    for (const r of [bySender, byEmail, overall]) if (r.error) throw r.error;
    if (
      (bySender.count ?? 0) >= PER_SENDER_MAX ||
      (byEmail.count ?? 0) >= PER_EMAIL_MAX
    ) {
      return json(
        { error: 'You’ve sent a few messages in the last hour. We’ve got them, and we’ll reply to each one.' },
        429,
        origin,
      );
    }
    if ((overall.count ?? 0) >= OVERALL_MAX) {
      // Public form: a log line, not a report, so a flood can't fill Sentry.
      console.warn('[website-contact] overall hourly limit reached');
      return json({ error: 'We can’t take messages for a little while. Please try again later.' }, 429, origin);
    }

    const category = `Website · ${topic}`;
    const { data: ticket, error: insertError } = await supabase
      .from('support_requests')
      .insert({
        source: 'website',
        user_id: null,
        category,
        description: reference ? `${message}\n\nBooking reference: ${reference}` : message,
        reporter_email: email,
        sender_name: name,
        sender_key: key,
        platform: 'Website',
      })
      .select('id, ticket_number')
      .single();
    if (insertError || !ticket) {
      throw new Error(`Could not save the website message: ${insertError?.message ?? 'no row returned'}`);
    }

    const ref = `#${ticket.ticket_number}`;
    const rows: Array<[string, string]> = [
      ['Ticket', ref],
      ['Sent from', 'The website contact form'],
      ['Topic', topic],
      ['Name', name],
      ['Email', email],
    ];
    if (reference) rows.push(['Booking reference', reference]);
    rows.push(['Received', new Date().toISOString()]);

    const { subject, html } = supportRequestEmail({
      ticketRef: ref,
      category,
      reporter: `${name} — ${email}`,
      description: message,
      rows,
      source: 'website',
    });

    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM_EMAIL, to: SUPPORT_EMAIL, reply_to: [email], subject, html }),
    });

    // The message is already saved, so a failed send is recorded rather than
    // reported to the visitor as lost.
    if (!emailRes.ok) {
      const errText = await emailRes.text();
      await supabase.from('support_requests').update({ notify_error: errText.slice(0, 2000) }).eq('id', ticket.id);
      reportError(`[website-contact] ${ref} saved but not emailed: ${errText}`);
      return json({ saved: true, notified: false, ticketNumber: ticket.ticket_number }, 200, origin);
    }

    await supabase.from('support_requests').update({ notified_at: new Date().toISOString() }).eq('id', ticket.id);
    return json({ saved: true, notified: true, ticketNumber: ticket.ticket_number }, 200, origin);
  } catch (error) {
    reportError('[website-contact] failed:', error);
    return json({ error: 'Something went wrong on our side.' }, 500, origin);
  }
});
