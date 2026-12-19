import fs from 'fs';
import path from 'path';

// On 2026-12-15 a provider typed 11 services into Edit Profile, tapped Save on
// each, and lost all of them: Save only kept a service in memory until the
// page's Publish. These pin the shape of the fix (the SQL side is tested in
// supabase/tests/database/services_save_one_and_recover.sql).
const read = (rel: string): string => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('Edit Profile saves a service on its own Save', () => {
  const screen = read('screens/provider/InfoRegScreen.tsx');
  const registration = read('services/database/registration.ts');
  const service = read('services/providerRegistrationService.ts');

  it("writes the service to the database from the sheet's Save", () => {
    const handler = screen.slice(screen.indexOf('const handleSaveService'));
    expect(handler.slice(0, 4000)).toContain('saveOneServiceToSupabase(');
    expect(service).toContain('saveProviderServiceRow(');
    expect(registration).toContain('rpc("save_provider_service"');
  });

  it('only deletes services this screen loaded when the page is published', () => {
    expect(registration).toContain('p_loaded_ids');
    expect(screen).toContain('knownServiceIdsRef');
  });

  it('warns before leaving with services that are not saved', () => {
    expect(screen).toContain("'beforeRemove'");
    expect(screen).toContain('providerSetup.unsavedServices.title');
  });

  it('marks recovered services with a "!" in Edit Profile and on My Profile', () => {
    expect(screen).toContain('providerSetup.recovered.title');
    expect(screen).toContain('attentionKeys=');
    expect(registration).toContain('needs_attention');
    expect(read('screens/provider/ProviderMyProfileScreen.tsx')).toContain('servicesNeedAttention');
  });
});
