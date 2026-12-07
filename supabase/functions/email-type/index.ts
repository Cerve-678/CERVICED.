// supabase/functions/email-type/index.ts
// Draws a line of display text in Bakbak One and returns it as a PNG, for the
// emails' wordmark, headlines and big amounts.
//
// Gmail never loads a custom font, so without this every headline in Gmail
// falls back to a plain bold face (user, 2026-12-02: show Bakbak as pictures
// of the words). The emails point <img> tags here, with the words as alt text.
//
// Public on purpose (verify_jwt = false in config.toml): Gmail's image proxy
// fetches these with no sign-in. Each link is signed by the email that made it
// (EMAIL_TYPE_SECRET), so nobody else can have pictures drawn. It only ever
// draws black or white capitals in our own font, from a short list of characters, at
// the few sizes the emails use, and it reads and writes nothing. White capitals
// are the dark-mode copy (`k=w`), shown instead of black when the mail app is dark.
import opentype from 'npm:opentype.js@1.3.4';
import { initWasm, Resvg } from 'npm:@resvg/resvg-wasm@2.6.2';
import { layoutTypeSvg, parseTypeRequest, type TypeFont } from '../_shared/typeImage.ts';
import { typeLinkPayload, typeLinkSignatureOk, typeSecret } from '../_shared/typeSignature.ts';
import { BAKBAK_ONE_LATIN_BASE64 } from './bakbakFont.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';

const RESVG_WASM = 'https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm';
/** SHA-256 of that exact file (the npm package's own copy matches). The
 *  download runs as code in this function, so it is checked before use. */
const RESVG_WASM_SHA256 = '22bf6e9f9a100d972da0411a69c5ba504367fc1fa87b3b64e3f35e53926d2d70';

// Once per warm instance: the renderer's WebAssembly and the parsed font.
let ready: Promise<TypeFont> | null = null;
function load(): Promise<TypeFont> {
  ready ??= (async () => {
    const wasm = await (await fetch(RESVG_WASM)).arrayBuffer();
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', wasm)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    if (digest !== RESVG_WASM_SHA256) throw new Error('resvg wasm does not match its checksum');
    await initWasm(wasm);
    const bytes = Uint8Array.from(atob(BAKBAK_ONE_LATIN_BASE64), (c) => c.charCodeAt(0));
    return opentype.parse(bytes.buffer) as unknown as TypeFont;
  })();
  return ready;
}

serveWithReporting('email-type', async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Not found', { status: 404 });
  const params = new URL(req.url).searchParams;
  const request = parseTypeRequest(params);
  if (!request) return new Response('Bad request', { status: 400 });
  // Only links our own emails signed: see _shared/typeSignature.ts.
  const secret = typeSecret();
  const payload = typeLinkPayload(params.get('t') ?? '', request.size, request.width, request.letterSpacing, request.ink);
  if (!secret || !typeLinkSignatureOk(payload, params.get('sig') ?? '', secret)) {
    return new Response('Forbidden', { status: 403 });
  }
  try {
    const font = await load();
    const drawn = layoutTypeSvg(font, request, request.ink === 'white' ? '#FFFFFF' : '#161616');
    if (!drawn) return new Response('Bad request', { status: 400 });
    const png = new Resvg(drawn.svg).render().asPng();
    return new Response(req.method === 'HEAD' ? null : png, {
      headers: {
        'Content-Type': 'image/png',
        // The same words always draw the same picture: let Gmail and browsers keep it.
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    // A failed start (the WebAssembly download, say) shouldn't stick: try again next time.
    ready = null;
    reportError('email-type failed', error instanceof Error ? error.message : error);
    return new Response('Could not draw', { status: 500 });
  }
});
