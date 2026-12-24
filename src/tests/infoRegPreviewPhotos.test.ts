// Info Reg's preview shows the photo of you, the cut-out and the photos
// picked in Preview → Options, as the page and Branding's Preview do
// (owner, 2026-12-24: "fix" to "it doesn't get your photo or your picks").

import { readFileSync } from 'fs';
import { join } from 'path';

jest.mock('../services/databaseService', () => ({}));

import type { DbProvider } from '../types/database';
import { providerRowToRegistrationData } from '../services/providerRegistrationService';

const row = { display_name: 'Test', service_category: 'LASHES' } as unknown as DbProvider;
const PICK = '11111111-1111-4111-8111-111111111111';

describe('Info Reg reads the photos the Preview draws', () => {
  it('reads the photo of you, the cut-out and the picks from the provider row', () => {
    const data = providerRowToRegistrationData({
      ...row,
      portrait_url: 'https://example.com/me.jpg',
      cutout_url: 'https://example.com/cutout.png',
      page_photo_picks: { about: [PICK], nonsense: ['x'] },
    });
    expect(data.portraitUrl).toBe('https://example.com/me.jpg');
    expect(data.cutoutUrl).toBe('https://example.com/cutout.png');
    expect(data.pagePhotoPicks).toEqual({ about: [PICK] });
  });

  it('reads none as none', () => {
    const data = providerRowToRegistrationData(row);
    expect(data.portraitUrl).toBeNull();
    expect(data.cutoutUrl).toBeNull();
    expect(data.pagePhotoPicks).toBeNull();
  });

  it('gives them to its preview', () => {
    const src = readFileSync(join(__dirname, '../screens/provider/InfoRegScreen.tsx'), 'utf8');
    expect(src).toContain('portraitUri={providerData.portraitUrl ?? null}');
    expect(src).toContain('cutoutUri={providerData.cutoutUrl ?? null}');
    expect(src).toContain('photoPicks={providerData.pagePhotoPicks ?? null}');
  });
});
