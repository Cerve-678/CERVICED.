import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..', '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('generated Supabase types', () => {
  it('types the one Supabase client with the generated Database', () => {
    const client = read('src/lib/supabase.ts');
    expect(client).toContain("import type { Database } from '../types/supabase';");
    expect(client).toMatch(/export const supabase = createClient<Database>\(/);
  });

  it('keeps src/types/supabase.ts as the generator wrote it', () => {
    const generated = read('src/types/supabase.ts');
    expect(generated.startsWith('// GENERATED from the linked Supabase project by `npm run gen:types`')).toBe(true);
    expect(generated).toContain('export type Database = {');
    // The generator widens every function argument to accept null.
    expect(generated).toMatch(/update_my_waitlist_dates: \{\s+Args: \{ p_entry_id: string \| null; p_preferred_dates: string\[\] \| null \}/);
  });

  it('can be regenerated with npm run gen:types', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts['gen:types']).toBe('node scripts/generate-supabase-types.mjs');
  });
});
