import { shortLineItems } from '../features/providers/page/shortLineItems';

describe('shortLineItems (Outline\'s little boxes)', () => {
  it('reads a short list, one item a line', () => {
    expect(shortLineItems('No makeup\nArrive on time\n\nSkip the caffeine')).toEqual(['No makeup', 'Arrive on time', 'Skip the caffeine']);
  });

  it('drops a bullet or dash at the start of a line', () => {
    expect(shortLineItems('- No makeup\n• Arrive on time\n* Dress comfy')).toEqual(['No makeup', 'Arrive on time', 'Dress comfy']);
  });

  it('leaves writing as writing: one paragraph, a long line, or too many lines', () => {
    expect(shortLineItems('Please arrive with clean lashes and no mascara so we can start on time.')).toBeNull();
    expect(shortLineItems('No makeup\nPlease come with completely clean lashes')).toBeNull();
    expect(shortLineItems(Array.from({ length: 9 }, (_, i) => `Item ${i}`).join('\n'))).toBeNull();
    expect(shortLineItems('Just one')).toBeNull();
    expect(shortLineItems('')).toBeNull();
  });
});
