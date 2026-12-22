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

/** A failure on Ideal Postcodes' side: say which, without the address. */
async function upstreamFailure(response: Response, step: string): Promise<Response> {
  let code: unknown = null;
  try {
    code = (await response.json())?.code;
  } catch {
    code = null;
  }
  // 401 bad key, 402 out of credit, 429 too many: all mean the lookup is down
  // for everyone until someone acts, so they go to Sentry.
  reportError(`[find-address-by-postcode] ${step} failed: HTTP ${response.status}, code ${String(code)}`);
  return json({ error: 'Address lookup unavailable' }, 503);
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
    const response = await fetch(
      `${API}/autocomplete/addresses/${encodeURIComponent(addressId)}/gbr?api_key=${encodeURIComponent(API_KEY)}`,
    );
    if (response.status === 404) return json({ error: 'Address not found' }, 404);
    if (!response.ok) return upstreamFailure(response, 'resolve');
    const resolved = toResolvedAddress((await response.json())?.result ?? {});
    if (!resolved) return json({ error: 'Address not found' }, 404);
    return json({ address: resolved });
  }

  const query = typeof body.query === 'string' ? body.query.trim() : '';
  if (query.length < 3 || query.length > 200) return json({ suggestions: [] });
  const response = await fetch(
    `${API}/autocomplete/addresses?api_key=${encodeURIComponent(API_KEY)}&context=gbr&limit=10&query=${encodeURIComponent(query)}`,
  );
  if (!response.ok) return upstreamFailure(response, 'suggest');
  return json({ suggestions: toSuggestions((await response.json())?.result?.hits) });
});
