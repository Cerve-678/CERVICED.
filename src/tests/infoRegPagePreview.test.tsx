// Info & Reg's Preview draws the provider's real page from the form, so it
// shows what clients will see, and its back chevron closes it
// (owner, 2026-12-29: "info reg preview needs to be more accurate",
// "fix back button").

import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

jest.mock('../services/databaseService', () => ({}));
jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));

import type { DbProvider } from '../types/database';
import { providerRowToRegistrationData, type ProviderRegistrationData, type ServiceData } from '../services/providerRegistrationService';
import { profileDataFromDraft } from '../features/provider-registration/draftPageData';
import { InfoRegPagePreview } from '../features/provider-registration/InfoRegPagePreview';

function service(id: number, name: string, extra: Partial<ServiceData> = {}): ServiceData {
  return {
    id, dbId: null, name, price: 40, duration: '1 hr 30', bufferBeforeMins: null, bufferAfterMins: null,
    description: '', images: [], addOnKeys: [], tags: [], techniqueTags: [], outcomeTags: [], occasionTags: [],
    trendNames: [], isPregnancySafe: true, patchTestRequired: false, minAge: null, contraindications: [],
    aftercareNotes: '', serviceType: '', hairTypesSuitable: [], audiences: [],
    ...extra,
  };
}

function draft(extra: Partial<ProviderRegistrationData> = {}): ProviderRegistrationData {
  const base = providerRowToRegistrationData({ display_name: 'Studio O', service_category: 'LASHES' } as unknown as DbProvider);
  return {
    ...base,
    serviceCategories: ['LASHES', 'BROWS'],
    categories: {
      Classic: [service(1, 'Classic set'), service(2, '  '), service(3, 'Lost one', { needsAttention: true })],
      Tint: [service(4, 'Brow tint')],
      Empty: [],
    },
    categoryServiceTypes: { Tint: 'BROWS' },
    categoryDescriptions: { Classic: ' One lash to each of yours. ' },
    ...extra,
  };
}

describe('the page Info & Reg previews', () => {
  it('lists the services clients would see, under their types, in the page’s own wording', () => {
    const page = profileDataFromDraft(draft(), { isLinkOnly: false, specialities: [] });
    expect(page.serviceTypes).toEqual(['LASHES', 'BROWS']);
    // Unnamed services, ones put back after being lost, and empty categories aren't on the page.
    expect(page.categoriesByType['LASHES']).toEqual({ Classic: [expect.objectContaining({ name: 'Classic set' })] });
    expect(Object.keys(page.categoriesByType['BROWS'] ?? {})).toEqual(['Tint']);
    expect(page.categories['Empty']).toBeUndefined();
    expect(page.categories['Classic']?.[0]?.duration).toBe('1h 30min');
    expect(page.categoryDescriptions['Classic']).toBe('One lash to each of yours.');
  });

  it('carries the photo of you, the cut-out and the picks', () => {
    const PICK = '11111111-1111-4111-8111-111111111111';
    const page = profileDataFromDraft(draft({
      portraitUrl: 'https://example.com/me.jpg',
      cutoutUrl: 'https://example.com/cutout.png',
      pagePhotoPicks: { about: [PICK] },
    }), { isLinkOnly: false, specialities: [] });
    expect(page.portraitUrl).toBe('https://example.com/me.jpg');
    expect(page.cutoutUrl).toBe('https://example.com/cutout.png');
    expect(page.pagePhotoPicks).toEqual({ about: [PICK] });
  });

  it('gives each service the add-ons ticked on it that clients can pick', () => {
    const page = profileDataFromDraft(draft({
      categories: { Classic: [service(1, 'Classic set', { addOnKeys: ['a', 'b'] })] },
      addOnLibrary: [
        { key: 'a', dbId: null, name: 'Bottom lashes', price: 10, description: '', extraMinutes: 15, isActive: true, appliesTo: 'services', categoryNames: [] },
        { key: 'b', dbId: null, name: 'Paused', price: 5, description: '', extraMinutes: 0, isActive: false, appliesTo: 'services', categoryNames: [] },
      ] as NonNullable<ProviderRegistrationData['addOnLibrary']>,
    }), { isLinkOnly: false, specialities: [] });
    expect(page.categories['Classic']?.[0]?.addOns?.map(addOn => addOn.name)).toEqual(['Bottom lashes']);
  });

  it('draws the real page, and the back chevron closes it', () => {
    const onClose = jest.fn();
    const screen = render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }}>
      <InfoRegPagePreview
        providerData={draft()}
        isLinkOnly={false}
        specialities={[]}
        portfolio={[]}
        topOnlyPhotos={[]}
        venuePhotos={[]}
        onClose={onClose}
      />
      </SafeAreaProvider>,
    );
    expect(screen.getAllByText('Classic set').length).toBeGreaterThan(0);
    expect(screen.queryByText('Lost one')).toBeNull();
    fireEvent.press(screen.getByLabelText('Back'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Owner, 2026-12-30: "can tiktok be added like instagram button at the top?"
  it('puts TikTok beside Instagram at the top, and each only when it is filled in', () => {
    const renderTop = (extra: Partial<ProviderRegistrationData>) => render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }}>
      <InfoRegPagePreview
        providerData={draft(extra)}
        isLinkOnly={false}
        specialities={[]}
        portfolio={[]}
        topOnlyPhotos={[]}
        venuePhotos={[]}
        onClose={jest.fn()}
      />
      </SafeAreaProvider>,
    );
    const both = renderTop({ instagram: 'studio.o', tiktok: '@studio.o.lashes' });
    expect(both.getByLabelText('Open @studio.o on Instagram')).toBeTruthy();
    expect(both.getByLabelText('Open @studio.o.lashes on TikTok')).toBeTruthy();
    both.unmount();

    const tiktokOnly = renderTop({ instagram: '', tiktok: 'studio.o.lashes' });
    expect(tiktokOnly.getByLabelText('Open @studio.o.lashes on TikTok')).toBeTruthy();
    expect(tiktokOnly.queryByLabelText(/on Instagram$/)).toBeNull();
  });

  it('is the page clients see, not a copy of it', () => {
    const preview = readFileSync(join(__dirname, '../features/provider-registration/InfoRegPagePreview.tsx'), 'utf8');
    expect(preview).toContain('<ProviderPageHero');
    expect(preview).toContain('<ProviderPageSheet');
    expect(preview).toContain('<ProviderPageServices');
    expect(preview).not.toContain('<ProfileStylePreview');
    const screen = readFileSync(join(__dirname, '../screens/provider/InfoRegScreen.tsx'), 'utf8');
    expect(screen).toContain('<InfoRegPagePreview');
    expect(screen).not.toContain('<ProfileStylePreview');
  });
});
