import { ratingLine } from '../features/home/WideProviderCard';
import { HOME_SECTIONS } from '../config/homeSections';

describe('Top rated wide card', () => {
  it('shows the rating to one place with its review count', () => {
    expect(ratingLine(4.857, 88)).toBe('★ 4.9 (88)');
    expect(ratingLine(5, 3)).toBe('★ 5.0 (3)');
  });

  it('leaves the count out when there is none, and the line out with no rating', () => {
    expect(ratingLine(4.2, 0)).toBe('★ 4.2');
    expect(ratingLine(4.2, undefined)).toBe('★ 4.2');
    expect(ratingLine(0, 12)).toBeNull();
  });

  it('is the card Top rated uses', () => {
    expect(HOME_SECTIONS.find(s => s.id === 'top-rated')?.cardStyle).toBe('wide');
  });
});
