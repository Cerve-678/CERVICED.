// Explore collection folders in real materials (2026-12-18): dalmatian, cow,
// zebra and croc sit beside the three pastels. The database only accepts the
// colours its CHECK lists, so the app's list and the latest migration's list
// must be the same seven; every material draws from two bundled pictures;
// a new collection is still suggested a pastel, never a material.

import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  COLLECTION_COLORS,
  COLLECTION_MATERIALS,
  COLLECTION_PLAIN_COLORS,
  suggestedCollectionColor,
} from '../types/collections';
import { COLLECTION_PALETTES } from '../constants/collectionColors';

const ROOT = join(__dirname, '..', '..');

function latestColorCheck(): string[] {
  const dir = join(ROOT, 'supabase', 'migrations');
  const files = readdirSync(dir)
    .filter(f => f.endsWith('.sql'))
    .sort()
    .filter(f => /CHECK\s*\(color IN \(/i.test(readFileSync(join(dir, f), 'utf8')));
  const last = files[files.length - 1];
  if (!last) throw new Error('no migration sets the explore_collections colour check');
  const sql = readFileSync(join(dir, last), 'utf8');
  const match = /CHECK\s*\(color IN \(([^)]*)\)\)/i.exec(sql);
  if (!match?.[1]) throw new Error(`no colour list in ${last}`);
  return match[1].split(',').map(v => v.trim().replace(/'/g, ''));
}

describe('collection folder materials', () => {
  it('lists the same colours as the database accepts', () => {
    expect([...COLLECTION_COLORS].sort()).toEqual(latestColorCheck().sort());
  });

  it('offers the four picked materials after the three pastels', () => {
    expect(COLLECTION_MATERIALS).toEqual(['dalmatian', 'cow', 'zebra', 'croc']);
    expect(COLLECTION_COLORS).toEqual([...COLLECTION_PLAIN_COLORS, ...COLLECTION_MATERIALS]);
  });

  it('draws every material from a back and a front picture, and no pastel from one', () => {
    for (const material of COLLECTION_MATERIALS) {
      expect(COLLECTION_PALETTES[material].texture).toEqual({ back: expect.anything(), front: expect.anything() });
    }
    for (const plain of COLLECTION_PLAIN_COLORS) {
      expect(COLLECTION_PALETTES[plain].texture).toBeUndefined();
    }
  });

  it('suggests the pastels in turn for a new collection, never a material', () => {
    const suggested = Array.from({ length: 10 }, (_, i) => suggestedCollectionColor(i));
    expect(suggested.slice(0, 4)).toEqual(['pink', 'blue', 'green', 'pink']);
    for (const color of suggested) expect(COLLECTION_PLAIN_COLORS).toContain(color);
  });
});
