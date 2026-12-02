import { readFileSync } from 'fs';
import { join } from 'path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', ...parts), 'utf8');

// On the website the booking sheet vanished on Continue, the provider page
// flashed through, and "Your booking" slid up over it. Both sheets fill the
// screen in the same colour, so one now replaces the other in place.
describe('website booking → checkout handover', () => {
  const page = read('web', 'ProviderWebPage.tsx');
  const sheet = read('components', 'BookingSheet.tsx');
  const checkout = read('web', 'WebCheckoutSheet.tsx');

  it("keeps the app's booking sheet sliding by default", () => {
    expect(sheet).toContain("animationType = 'slide'");
    expect(sheet).toContain('animationType={animationType} onShow={onShow}');
  });

  it('swaps the sheets without sliding, and only takes the old one away once the new one shows', () => {
    expect(page).toContain("const sheetAnimation = handingOver ? 'none' : 'slide';");
    expect(page).toMatch(/const checkoutShown = useCallback\(\(\) => \{\s+if \(handingOver\) setSheetVisible\(false\);/);
    expect(page).toMatch(/const bookingSheetShown = useCallback\(\(\) => \{\s+if \(handingOver\) setCheckoutVisible\(false\);/);
    // BookingSheet calls onClose right after onSubmit; that close is skipped.
    expect(page).toMatch(/if \(submittedRef\.current\) \{\s+submittedRef\.current = false;\s+return;/);
  });

  it('keeps each sheet drawn while it slides away after ✕', () => {
    // The service isn't cleared on close (BookingSheet draws nothing without one).
    expect(page).not.toContain('setSheetService(null)');
    expect(page).toContain('isVisible={sheetVisible && sheetService !== null}');
    expect(checkout).toContain('const summary = latest ?? lastSummary.current;');
    expect(checkout).toContain('visible={visible && summary !== null}');
  });
});
