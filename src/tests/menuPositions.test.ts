import { readFileSync } from 'fs';
import { join } from 'path';
import { menuPositions } from '../features/provider-registration/menuPositions';

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

describe('menuPositions', () => {
  it('numbers services across the whole menu, category after category', () => {
    const a1 = { id: 'a1' };
    const a2 = { id: 'a2' };
    const b1 = { id: 'b1' };
    const positions = menuPositions({ Lashes: [a1, a2], Brows: [b1] });
    expect(positions.get(a1)).toBe(0);
    expect(positions.get(a2)).toBe(1);
    expect(positions.get(b1)).toBe(2);
  });

  it('follows the order the categories were dragged into', () => {
    const a1 = { id: 'a1' };
    const b1 = { id: 'b1' };
    const positions = menuPositions({ Brows: [b1], Lashes: [a1] });
    // Brows was dragged in front, so its first service now comes first. With
    // per-category numbering both were 0 and the reload picked either.
    expect(positions.get(b1)).toBe(0);
    expect(positions.get(a1)).toBe(1);
  });

  it('gives no two services the same number', () => {
    const categories = {
      Nails: [{ id: 1 }, { id: 2 }, { id: 3 }],
      Lashes: [{ id: 4 }],
      Brows: [{ id: 5 }, { id: 6 }],
    };
    const values = [...menuPositions(categories).values()];
    expect(new Set(values).size).toBe(values.length);
  });
});

describe('saved order keeps the category order', () => {
  const service = read('services/providerRegistrationService.ts');
  const screen = read('screens/provider/InfoRegScreen.tsx');
  const myServices = read('services/database/services.ts');

  it('publishes every service at its place in the whole menu', () => {
    const loop = service.slice(service.indexOf('const servicesPayload'), service.indexOf('await replaceProviderServiceCatalog'));
    expect(loop).toContain('menuPositions(');
    expect(loop).not.toMatch(/sortOrder < services\.length/);
  });

  it('matches new services back to their add-ons by the same number', () => {
    const addOns = service.slice(service.indexOf('// 5a. Add-ons'), service.indexOf('await replaceProviderAddOns'));
    expect(addOns).toContain('menuPositions(');
    expect(addOns).not.toContain('.indexOf(svc)');
  });

  it('saves a single service without tying with another category', () => {
    const single = service.slice(
      service.indexOf('export async function saveOneServiceToSupabase'),
      service.indexOf('export async function saveProviderToSupabase'),
    );
    // Keeps its stored number, or goes after the provider's last service.
    expect(single).toContain('getProviderServicePositions(providerId)');
    expect(single).toContain('own?.sort_order');
    expect(single).not.toMatch(/sortOrder: number/);
    const handler = screen.slice(screen.indexOf('const handleSaveService'));
    const call = handler.slice(handler.indexOf('saveOneServiceToSupabase('), handler.indexOf('saveOneServiceToSupabase(') + 120);
    expect(call).toContain('currentCategory, saved');
  });

  it('adds a My Services service after every other service, not just its category', () => {
    const create = myServices.slice(myServices.indexOf('export async function createMyService'));
    const lookup = create.slice(0, create.indexOf('.insert('));
    expect(lookup).not.toContain('.eq("category_name", categoryName)');
  });
});
