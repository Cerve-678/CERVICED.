import { readFileSync } from 'fs';
import { join } from 'path';
import { ADD_ON_DESCRIPTION_LIMIT } from '../features/provider-registration/addOnLibrary';

const read = (file: string) => readFileSync(join(__dirname, '..', file), 'utf8');

/** Every <Text …> whose own content mentions `content`, as its opening tag. */
function tagsAround(source: string, content: RegExp): string[] {
  return [...source.matchAll(/<Text\b((?:[^>]|=>)*)>([^<]*)/g)]
    .filter(([, , body]) => content.test(body!))
    .map(([, props]) => props!);
}

describe('an add-on’s own words are never cut off', () => {
  it.each([
    ['features/bookings/BookingSheet.tsx', /\{(a|addOn)\.(name|description)\}/],
    ['features/bookings/MultiBookingSheet.tsx', /\{a\.name\}|addOnsLine/],
    ['features/bookings/AddOnPickerModal.tsx', /\{addOn\.(name|description)\}/],
    ['screens/client/BookingDetailScreen.tsx', /\{a\.name\}/],
    ['screens/client/BookingsScreen.tsx', /\{a\.name\}/],
    ['screens/client/CartScreen.tsx', /cart\.card\.addOns/],
    ['features/provider-registration/AddOnLibrarySection.tsx', /\{item\.name\}/],
    ['features/provider-registration/ServiceAddOnsField.tsx', /\{item\.name\}/],
  ])('%s', (file, content) => {
    const tags = tagsAround(read(file), content);
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) expect(tag).not.toContain('numberOfLines');
  });

  it('a long name wraps beside its price instead of pushing it off the sheet', () => {
    expect(read('features/bookings/BookingSheet.tsx')).toMatch(/addOnSummaryName: \{ flex: 1/);
    for (const file of ['screens/client/BookingDetailScreen.tsx', 'screens/client/BookingsScreen.tsx']) {
      for (const tag of tagsAround(read(file), /• \{a\.name\}/)) expect(tag).toContain('flex: 1');
    }
  });

  it('the box and the database stop at the same length', () => {
    // Raise one and the other must follow: the database refuses a longer save.
    const migration = readFileSync(join(__dirname, '../../supabase/migrations/20261219140000_add_on_descriptions_600.sql'), 'utf8');
    expect(migration).toContain(`char_length(description) <= ${ADD_ON_DESCRIPTION_LIMIT}`);
    expect(migration).toContain(`char_length(v_desc) > ${ADD_ON_DESCRIPTION_LIMIT} THEN`);
  });

  it('the description box says how much room is left', () => {
    const editor = read('features/provider-registration/AddOnEditorModal.tsx');
    expect(editor).toContain('maxLength={ADD_ON_DESCRIPTION_LIMIT}');
    expect(editor).toContain('count: description.length, max: ADD_ON_DESCRIPTION_LIMIT');
  });
});
