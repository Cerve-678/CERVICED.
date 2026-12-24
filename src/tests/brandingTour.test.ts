import fs from 'fs';
import path from 'path';
import { BRANDING_PREVIEW_TOUR_STEPS, BRANDING_TOUR_STEPS } from '../features/providers/brandingTour';
import { TOUR_CURRENT_VERSION, TOUR_KEYS } from '../utils/coachMarkTours';

const read = (rel: string) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('the Branding walk-through', () => {
  it('rings Preview first, then the four parts, then the ⓘ', () => {
    expect(BRANDING_TOUR_STEPS.map(s => s.key)).toEqual(['preview', 'parts', 'info']);
  });

  it('carries on in Preview: the styles, Options, close, then where the finished page is', () => {
    expect(BRANDING_PREVIEW_TOUR_STEPS.map(s => s.key)).toEqual(['styles', 'options', 'close', 'badge']);
  });

  it('names all four parts of Branding as the tabs are labelled', () => {
    const parts = BRANDING_TOUR_STEPS.find(s => s.key === 'parts')!;
    for (const label of ['Colours', 'Layout', 'Name', 'Custom']) expect(parts.body).toContain(label);
    expect(parts.body).toContain('moving background');
  });

  it('points at the logo on the dashboard for the page working as clients get it, and says when it opens', () => {
    const last = BRANDING_PREVIEW_TOUR_STEPS[BRANDING_PREVIEW_TOUR_STEPS.length - 1]!;
    expect(last.body).toContain('tap your logo at the top right of your dashboard');
    expect(last.body).toContain('once you’re live');
  });

  it('has its own tour keys, each at a version', () => {
    expect(TOUR_CURRENT_VERSION[TOUR_KEYS.PROVIDER_BRANDING]).toBe(1);
    expect(TOUR_CURRENT_VERSION[TOUR_KEYS.PROVIDER_BRANDING_PREVIEW]).toBe(1);
  });

  it('is wired to the real targets on both screens', () => {
    const screen = read('screens/provider/BrandingScreen.tsx');
    expect(screen).toContain('ref={tourPreviewRef}');
    expect(screen).toContain('ref={tourPartsRef}');
    expect(screen).toContain('ref={tourInfoRef}');
    expect(screen).toContain('walkThrough={previewTourOwed}');
    const frame = read('features/providers/BrandingPreviewFrame.tsx');
    expect(frame).toContain('ref={tourOptionsRef}');
    expect(frame).toContain('ref={tourCloseRef}');
    expect(frame).toContain('ref={tourBadgeRef}');
  });
});
