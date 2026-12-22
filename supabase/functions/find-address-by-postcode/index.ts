import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';
import { ADDRESS_ID_PATTERN, toResolvedAddress, toSuggestions } from '../_shared/ukAddress.ts';

// Royal Mail addresses (PAF) through Ideal Postcodes, for the address search.
// Two steps, as Ideal Postcodes bills them:
//   { query }     → up to 10 suggestions as the person types. Free.
//   { addressId } → the full address and its map point. One paid lookup.
// The key is a server secret (IDEAL_POSTCODES_API_KEY) and never reaches the
// app. Without it this answers 503 and the app keeps its on-device search.
// Neither the typed text nor the address is ever written to a log: it's a
// home address as often as a shop's.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const API = 'https://api.ideal-postcodes.co.uk/v1';
const API_KEY = Deno.env.get('IDEAL_POSTCODES_API_KEY');

interface RequestBody {
  query?: unknown;
  addressId?: unknown;
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Each kind of failure is reported once per running instance: an outage
// would otherwise send one alert per letter typed.
const reported = new Set<string>();
function reportOnce(message: string): void {
  if (reported.has(message)) return;
  reported.add(message);
  reportError(message);
}

/**
 * Fetch from Ideal Postcodes, or null if the request never got an answer.
 * The URL carries the key and the typed address, and a network error's
 * message repeats the URL, so the error itself is never passed on: only the
 * step and the error's kind.
 */
async function callIdeal(url: string, step: string): Promise<Response | null> {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch (error) {
    reportOnce(`[find-address-by-postcode] ${step} got no answer: ${error instanceof Error ? error.name : 'unknown'}`);
    return null;
  }
}

/** A failure on Ideal Postcodes' side: say which, without the address. */
async function upstreamFailure(response: Response | null, step: string): Promise<Response> {
  if (response) {
    let code: unknown = null;
    try {
      code = (await response.json())?.code;
    } catch {
      code = null;
    }
    // 401 bad key, 402 out of credit, 429 too many: all mean the lookup is
    // down for everyone until someone acts, so they go to Sentry.
    reportOnce(`[find-address-by-postcode] ${step} failed: HTTP ${response.status}, code ${String(code)}`);
  }
  return json({ error: 'Address lookup unavailable' }, 503);
}

// Picking an address is a paid lookup, so one account can pick at most
// RESOLVES_PER_HOUR in an hour on this instance. Real people pick one or two;
// this only stops a loop. The hard ceiling is the prepaid credit (and any
// daily limit set on the key) at Ideal Postcodes.
const RESOLVES_PER_HOUR = 30;
const resolvesByUser = new Map<string, number[]>();
function overResolveLimit(userId: string): boolean {
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (resolvesByUser.get(userId) ?? []).filter(at => at > hourAgo);
  if (recent.length >= RESOLVES_PER_HOUR) {
    resolvesByUser.set(userId, recent);
    return true;
  }
  recent.push(Date.now());
  resolvesByUser.set(userId, recent);
  return false;
}

serveWithReporting('find-address-by-postcode', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Lookups cost money, so only a signed-in person can make them.
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Missing authorization' }, 401);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return json({ error: 'Invalid session' }, 401);

  if (!API_KEY) return json({ error: 'Address lookup is not configured' }, 503);

  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }

  if (typeof body.addressId === 'string') {
    const addressId = body.addressId.trim();
    if (!ADDRESS_ID_PATTERN.test(addressId)) return json({ error: 'Invalid address' }, 400);
    if (overResolveLimit(user.id)) return json({ error: 'Too many address lookups' }, 429);
    const response = await callIdeal(
      `${API}/autocomplete/addresses/${encodeURIComponent(addressId)}/gbr?api_key=${encodeURIComponent(API_KEY)}`,
      'resolve',
    );
    if (response?.status === 404) return json({ error: 'Address not found' }, 404);
    if (!response?.ok) return upstreamFailure(response, 'resolve');
    const resolved = toResolvedAddress((await response.json())?.result ?? {});
    if (!resolved) return json({ error: 'Address not found' }, 404);
    return json({ address: resolved });
  }

  const query = typeof body.query === 'string' ? body.query.trim() : '';
  if (query.length < 3 || query.length > 200) return json({ suggestions: [] });
  const response = await callIdeal(
    `${API}/autocomplete/addresses?api_key=${encodeURIComponent(API_KEY)}&context=gbr&limit=10&query=${encodeURIComponent(query)}`,
    'suggest',
  );
  if (!response?.ok) return upstreamFailure(response, 'suggest');
  return json({ suggestions: toSuggestions((await response.json())?.result?.hits) });
});
