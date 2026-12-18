import { pngHasAlpha } from '../services/providerRegistrationService';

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
