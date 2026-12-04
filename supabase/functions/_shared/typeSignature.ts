// supabase/functions/_shared/typeSignature.ts
// Signs an email-type image link, so the public function only draws pictures
// for links our own emails made. Without it, anyone could ask for endless
// different words and spend the function's quota (security review,
// 2026-12-02). The emails sign with EMAIL_TYPE_SECRET; the function checks.
import { Buffer } from 'node:buffer';
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Bumped whenever the drawing changes, so mail apps fetch the new picture
 *  instead of a copy they cached for a year. 2: drawn at 3x (2026-12-02). */
export const TYPE_LINK_VERSION = 2;

/** Black, or white for the dark-mode copy of the same words. */
export type TypeInk = 'black' | 'white';

/** The exact query an email-type link carries, in this order, minus `sig`.
 *  White adds `k=w`; black adds nothing, so links already sent stay valid. */
export function typeLinkPayload(text: string, size: number, width: number, spacing: number, ink: TypeInk = 'black'): string {
  return `t=${encodeURIComponent(text)}&s=${size}&w=${width}&ls=${spacing}${ink === 'white' ? '&k=w' : ''}&v=${TYPE_LINK_VERSION}`;
}

export function signTypeLink(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex').slice(0, 32);
}

export function typeLinkSignatureOk(payload: string, sig: string, secret: string): boolean {
  const want = Buffer.from(signTypeLink(payload, secret));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

/**
 * The signing secret where the code is running: Deno's environment in an edge
 * function, Node's in the tests. Empty means no pictures — every headline
 * falls back to text rather than an image that would be refused.
 */
export function typeSecret(): string {
  const deno = (globalThis as { Deno?: { env: { get(key: string): string | undefined } } }).Deno;
  const node = (globalThis as { process?: { env: Record<string, string | undefined> } }).process;
  return deno?.env.get('EMAIL_TYPE_SECRET') ?? node?.env.EMAIL_TYPE_SECRET ?? '';
}
