import { spacingFilters } from '../services/database/spacingFilters';

it.each(['gelnails', 'gel nails', 'gelna ils', 'gel.nails'])('matches different spacing for %s', query => {
  const [filter] = spacingFilters([query], ['name']);
  const pattern = new RegExp(filter!.split('"')[1]!, 'i');
  for (const name of ['Gel Nails', 'GelNails', 'Gel  Nails', 'gel_nails', 'Gel-Nails']) {
    expect(name).toMatch(pattern);
  }
  expect('Gel removal and nails').not.toMatch(pattern);
  expect('Nails Gel').not.toMatch(pattern);
});

it('never treats user input as regex syntax', () => {
  expect(spacingFilters(['.*', 'a|b', 'a+b', 'a{2}', '   '], ['name'])).toEqual([]);
});

it('keeps the web address short enough for the live API, however much is typed', () => {
  const terms = ['silk press and curl', 'box braids with boho curls', 'gel overlay with french tips',
    'russian volume lashes', 'silk press and curl with deep condition treatment'];
  const filters = spacingFilters(terms, ['display_name', 'instagram', 'custom_service_type']);
  expect(filters.length).toBeGreaterThan(0);
  expect(encodeURIComponent(filters.join(',')).length).toBeLessThan(6000);
});
