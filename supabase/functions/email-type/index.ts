// supabase/functions/email-type/index.ts
// Draws a line of display text in Bakbak One and returns it as a PNG, for the
// emails' wordmark, headlines and big amounts.
//
// Gmail never loads a custom font, so without this every headline in Gmail
// falls back to a plain bold face (user, 2026-12-02: show Bakbak as pictures
// of the words). The emails point <img> tags here, with the words as alt text.
//
// Public on purpose (verify_jwt = false in config.toml): Gmail's image proxy
// fetches these with no sign-in. It only ever draws black capitals in our own
// font, from a short list of characters, at a few sizes — parseTypeRequest
// refuses anything else — and it reads and writes nothing.
import opentype from 'npm:opentype.js@1.3.4';
import { initWasm, Resvg } from 'npm:@resvg/resvg-wasm@2.6.2';
import { layoutTypeSvg, parseTypeRequest, type TypeFont } from '../_shared/typeImage.ts';
import { BAKBAK_ONE_LATIN_BASE64 } from './bakbakFont.ts';

const RESVG_WASM = 'https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm';

// Once per warm instance: the renderer's WebAssembly and the parsed font.
let ready: Promise<TypeFont> | null = null;
function load(): Promise<TypeFont> {
  ready ??= (async () => {
    await initWasm(fetch(RESVG_WASM));
    const bytes = Uint8Array.from(atob(BAKBAK_ONE_LATIN_BASE64), (c) => c.charCodeAt(0));
    return opentype.parse(bytes.buffer) as unknown as TypeFont;
  })();
  return ready;
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response('Not found', { status: 404 });
  const request = parseTypeRequest(new URL(req.url).searchParams);
  if (!request) return new Response('Bad request', { status: 400 });
  try {
    const font = await load();
    const drawn = layoutTypeSvg(font, request);
    if (!drawn) return new Response('Bad request', { status: 400 });
    const png = new Resvg(drawn.svg).render().asPng();
    return new Response(png, {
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
    console.error('email-type failed', error instanceof Error ? error.message : error);
    return new Response('Could not draw', { status: 500 });
  }
});
