import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'react-native';
import type { ServiceData } from '../services/providerRegistrationService';
import { createServiceDraft } from '../features/provider-registration/serviceDraft';
import type { AddOnLibraryItem } from '../features/provider-registration/addOnLibrary';
import {
  UNPUBLISHED_SERVICES_KEY_PREFIX,
  keepUnpublishedServices,
  readUnpublishedServices,
  unpublishedServicesOf,
  withUnpublishedServices,
} from '../features/provider-registration/unpublishedServices';

const service = (name: string, over: Partial<ServiceData> = {}): ServiceData =>
  ({ ...createServiceDraft({ name }), ...over } as ServiceData);
const addOn = (key: string, name: string, dbId: string | null = null): AddOnLibraryItem => ({
  key, dbId, name, price: 5, description: '', extraMinutes: 0, isActive: true, appliesTo: 'services', categoryNames: [],
});
const blank = { categories: {}, categoryDescriptions: {}, categoryServiceTypes: {} };

beforeEach(async () => { await AsyncStorage.clear(); });
afterEach(() => { jest.restoreAllMocks(); });

describe('services typed before the first publish', () => {
  it('come back as they were the next time setup opens', async () => {
    const typed = {
      categories: { Lashes: [service('Classic set', { price: 45, addOnKeys: ['new:1'] })] },
      categoryDescriptions: { Lashes: 'Full sets' },
      categoryServiceTypes: { Lashes: 'LASHES' },
      addOnLibrary: [addOn('new:1', 'Removal')],
    };
    expect(await keepUnpublishedServices('u1', unpublishedServicesOf(typed))).toBe(true);
    expect(withUnpublishedServices(blank, await readUnpublishedServices('u1'))).toEqual(typed);
    expect(await readUnpublishedServices('u2')).toBeNull();
  });

  it('are only the ones the database does not have', () => {
    const data = { ...blank, categories: { Lashes: [service('Saved', { dbId: 'a' }), service('Typed')], Brows: [service('Tint', { dbId: 'b' })] } };
    expect(Object.entries(unpublishedServicesOf(data)!.categories).map(([c, l]) => [c, l.map(s => s.name)]))
      .toEqual([['Lashes', ['Typed']]]);
    expect(unpublishedServicesOf({ ...blank, categories: { Lashes: [service('Saved', { dbId: 'a' })] } })).toBeNull();
  });

  it('are not doubled when a publish had saved them, and keep a saved add-on ticked', () => {
    const kept = unpublishedServicesOf({
      ...blank,
      categories: { Lashes: [service('Classic set'), service('Volume set', { addOnKeys: ['new:1', 'gone'] })] },
      addOnLibrary: [addOn('new:1', 'Removal')],
    });
    const merged = withUnpublishedServices({
      ...blank,
      categories: { Lashes: [service('classic set ', { dbId: 'a' })] },
      addOnLibrary: [addOn('db-1', 'removal', 'db-1')],
    }, kept);
    expect(merged.categories['Lashes']!.map(s => s.name)).toEqual(['classic set ', 'Volume set']);
    expect(merged.categories['Lashes']![1]!.addOnKeys).toEqual(['db-1']);
    expect(merged.addOnLibrary).toHaveLength(1);
  });

  it('leave off a photo the phone has since cleared', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation(((uri: string, ok: (w: number, h: number) => void, fail?: (e: unknown) => void) => {
      if (uri.includes('gone')) fail?.(new Error('missing')); else ok(1, 1);
    }) as typeof Image.getSize);
    const images = [{ uri: 'file:///gone.jpg', fit: 'cover' as const }, { uri: 'file:///here.jpg', fit: 'contain' as const }];
    await keepUnpublishedServices('u1', unpublishedServicesOf({ ...blank, categories: { Lashes: [service('Set', { images })] } }));
    expect((await readUnpublishedServices('u1'))!.categories['Lashes']![0]!.images).toEqual([images[1]]);
  });

  it('clear in order, and never stop the profile opening', async () => {
    const kept = unpublishedServicesOf({ ...blank, categories: { Lashes: [service('Set')] } });
    void keepUnpublishedServices('u1', kept);
    void keepUnpublishedServices('u1', null);
    expect(await readUnpublishedServices('u1')).toBeNull();
    await AsyncStorage.setItem(`${UNPUBLISHED_SERVICES_KEY_PREFIX}u1`, '{broken');
    expect(await readUnpublishedServices('u1')).toBeNull();
  });
});

describe('Edit Profile', () => {
  const screen = fs.readFileSync(path.join(__dirname, '../screens/provider/InfoRegScreen.tsx'), 'utf8');

  it('keeps them, puts them back, and clears the copy after a publish', () => {
    expect(screen).toContain('readUnpublishedServices(userId)');
    expect(screen).toContain('withUnpublishedServices(prev, kept)');
    expect(screen).toContain('keepUnpublishedServices(keepingServicesFor, null)');
  });

  it('asks before closing a service with unsaved changes, however it is closed', () => {
    const sheet = screen.slice(screen.indexOf('const ServiceModalInner'), screen.indexOf('// Add Category Modal'));
    expect(sheet).toContain('providerSetup.service.closeUnsavedTitle');
    expect(sheet).toContain('onRequestClose={requestClose}');
    expect(sheet.match(/tapLight\(\); requestClose\(\);/g)).toHaveLength(2);
    expect(sheet).toContain('<SheetDialogHost />');
  });
});
