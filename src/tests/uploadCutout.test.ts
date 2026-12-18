import { heifHasAlpha, imageHasAlpha, pngHasAlpha } from '../services/providerRegistrationService';

/** A PNG's first 26 bytes: the signature, the IHDR chunk's length and name,
 *  width, height, bit depth, then the colour type at byte 25. */
function pngHeader(colourType: number): Uint8Array {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
  bytes[24] = 8;
  bytes[25] = colourType;
  return bytes;
}

describe('a cut-out keeps its see-through parts only when it has them', () => {
  it('reads colour + alpha and grey + alpha PNGs as see-through', () => {
    expect(pngHasAlpha(pngHeader(6))).toBe(true);
    expect(pngHasAlpha(pngHeader(4))).toBe(true);
  });

  it('reads a plain colour PNG (a screenshot) and a JPEG as solid', () => {
    expect(pngHasAlpha(pngHeader(2))).toBe(false);
    const jpeg = new Uint8Array(33);
    jpeg.set([0xff, 0xd8, 0xff], 0);
    jpeg[25] = 6;
    expect(pngHasAlpha(jpeg)).toBe(false);
  });
});

describe('the cut-out is its own picture, apart from "A photo of you"', () => {
  const fs = require('fs') as typeof import('fs');
  const path = require('path') as typeof import('path');
  const read = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

  it('is read by the public page and by Branding', () => {
    const providers = read('services/database/providers.ts');
    expect(providers).toMatch(/portrait_url,\s*cutout_url,/);
    expect(providers).toContain('portrait_url, cutout_url")');
  });

  it('has its own section in Branding, saved as cutout_url', () => {
    const branding = read('screens/provider/BrandingScreen.tsx');
    expect(branding).toContain('A cut-out of you');
    expect(branding).toContain('A photo of you');
    expect(branding).toContain('cutout_url: cutoutUrl');
  });

  it('comes with its migration', () => {
    const sql = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/20261218130000_providers_cutout_url.sql'), 'utf8');
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS cutout_url text/);
  });
});

/** A HEIC's start: a box size, 'ftyp', its brand, then a meta box naming its layers. */
function heic(layers: string): Uint8Array {
  const text = `\u0000\u0000\u0000\u0018ftypheic\u0000\u0000\u0000\u0000mif1heic\u0000\u0000\u0001\u0000meta${layers}`;
  return Uint8Array.from(Array.from(text, ch => ch.charCodeAt(0)));
}

describe('a cut-out saved from iPhone Photos as HEIC keeps its see-through parts', () => {
  it('reads an alpha layer in a HEIC (iPhone\'s lifted-out subject)', () => {
    expect(heifHasAlpha(heic('auxCurn:mpeg:mpegB:cicp:systems:auxiliary:alpha\u0000'))).toBe(true);
    expect(heifHasAlpha(heic('auxCurn:mpeg:hevc:2015:auxid:1\u0000'))).toBe(true);
    expect(imageHasAlpha(heic('auxCurn:mpeg:mpegB:cicp:systems:auxiliary:alpha\u0000'))).toBe(true);
  });

  it('reads a camera photo\'s depth and HDR layers as solid', () => {
    expect(heifHasAlpha(heic('auxCurn:com:apple:photo:2020:aux:hdrgainmap\u0000auxCurn:com:apple:photo:2018:aux:portraiteffectsmatte\u0000'))).toBe(false);
    expect(heifHasAlpha(heic(''))).toBe(false);
  });

  it('reads only HEIF files, not a PNG or JPEG that happens to hold the words', () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, ...Array.from('auxiliary:alpha', ch => ch.charCodeAt(0))]);
    expect(heifHasAlpha(jpeg)).toBe(false);
    expect(imageHasAlpha(jpeg)).toBe(false);
  });
});
