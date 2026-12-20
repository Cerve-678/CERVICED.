import { heroPress, ringWords } from '../features/providers/heroes/EmbossedHero';
import { contrastRatio } from '../constants/providerThemes';

describe('Embossed top', () => {
  it('presses the name in the backdrop\'s own colour, a blind emboss, on pale and dark card', () => {
    for (const backdrop of ['#DCC4C7', '#F4ECEC', '#4A2C1E', '#1F1A1C']) {
      const { face, edges } = heroPress(backdrop);
      // Tone on tone: the face is all but the backdrop itself.
      expect(contrastRatio(face, backdrop)).toBeLessThan(1.2);
      // No drop shadow under the letters: only the lit and shaded edges.
      expect(edges.drop).toBe('transparent');
    }
  });

  it('sets the place round the ring in capitals, keeping a long one to its first part', () => {
    expect(ringWords('Hackney, London')).toBe('HACKNEY, LONDON');
    expect(ringWords('Stoke Newington, North London')).toBe('STOKE NEWINGTON');
  });
});
