// src/utils/expiredTokenRetry.ts
// Resends a database request once when the only thing wrong with it was an
// expired sign-in token.
//
// Why this exists: supabase-js puts the access token on a request just before
// sending it, after checking it isn't about to expire. iOS can suspend the app
// between that moment and the request leaving the phone. On 2026-12-24 the
// payout card's load stopped mid-way at 09:19, the app sat in the background
// for 45 minutes, and on return its next two requests went out carrying the
// 09:19 token, which had expired at 09:54. The server refused them with
// PGRST303 "JWT expired" a second before the app's own refresh landed, and
// the card fell back to its totals until the provider left and came back.
//
// Only PostgREST (/rest/v1/) is retried: a request it refuses for an expired
// token never ran, so sending it again can't do anything twice. Auth, Storage
// and Edge Functions pass straight through. A request is retried at most
// once, only when it carried a token, and only with a newer token for the
// same person: if someone else has signed in since, it isn't sent as them.

type Fetch = typeof fetch;

/** PostgREST's code for a request whose JWT has expired. */
export const JWT_EXPIRED_CODE = 'PGRST303';

function requestUrl(input: RequestInfo | URL): string {
  return typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
}

function bearerToken(headers: Headers): string | null {
  const value = headers.get('Authorization');
  return value?.startsWith('Bearer ') ? value.slice('Bearer '.length) : null;
}

/** The user id (`sub`) inside a JWT, or null if it can't be read. */
export function tokenSubject(token: string): string | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as { sub?: unknown };
    return typeof claims.sub === 'string' ? claims.sub : null;
  } catch {
    return null;
  }
}

async function isJwtExpired(response: Response): Promise<boolean> {
  if (response.status !== 401) return false;
  try {
    const body = (await response.clone().json()) as { code?: unknown };
    return body.code === JWT_EXPIRED_CODE;
  } catch {
    return false;
  }
}

/**
 * Wraps `baseFetch` so a PostgREST request refused as "JWT expired" is sent
 * again once with the token `getAccessToken` returns now. `getAccessToken`
 * must refresh an expired session (supabase-js's `auth.getSession()` does)
 * and return null when there is no session.
 */
export function createExpiredTokenRetryFetch(
  baseFetch: Fetch,
  getAccessToken: () => Promise<string | null>,
): Fetch {
  return async (input, init) => {
    const response = await baseFetch(input, init);
    // Only plain URL requests with a resendable body: supabase-js's PostgREST
    // client sends a string URL and a string (or no) body.
    if (typeof input !== 'string' || !input.includes('/rest/v1/')) return response;
    if (init?.body != null && typeof init.body !== 'string') return response;
    if (!(await isJwtExpired(response))) return response;

    const headers = new Headers(init?.headers);
    const sentToken = bearerToken(headers);
    if (!sentToken) return response;
    const sentBy = tokenSubject(sentToken);
    if (!sentBy) return response;
    const freshToken = await getAccessToken();
    if (!freshToken || freshToken === sentToken || tokenSubject(freshToken) !== sentBy) return response;

    headers.set('Authorization', `Bearer ${freshToken}`);
    return baseFetch(requestUrl(input), { ...init, headers });
  };
}
