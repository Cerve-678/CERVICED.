import { __formatAddressForTest as formatAddress, keepWhatWasTyped, typedAddressLine } from '../components/AddressPicker';
import { asUkQuery } from '../services/ukGeocode';

type Geo = Parameters<typeof formatAddress>[0];
const geo = (parts: Partial<Geo>): Geo => ({
  name: null, streetNumber: null, street: null, district: null,
  city: null, region: null, postalCode: null, country: null,
  subregion: null, timezone: null, isoCountryCode: null,
  ...parts,
} as Geo);

// The provider's private street address is the one field Publish hard-requires
// and the one a client is eventually handed. It was being STORED doubled —
// live rows read "207A Saint John's Road 207A Saint John's Road" — because iOS
// returns the whole street line in `name` and again split across
// streetNumber/street, and the dedupe only compared the parts for equality.
describe('formatAddress', () => {
  it('does not repeat a street line iOS returned both whole and split', () => {
    expect(formatAddress(geo({
      name: "207A Saint John's Road", streetNumber: '207A', street: "Saint John's Road",
      city: 'London', postalCode: 'SW11 1QW',
    }))).toBe("207A Saint John's Road, London, SW11 1QW");
  });

  it('keeps a real building name that leads the street line', () => {
    expect(formatAddress(geo({
      name: 'Wellspring House', streetNumber: '11', street: 'Seagull Lane',
      city: 'London', postalCode: 'E9 5AB',
    }))).toBe('Wellspring House 11 Seagull Lane, London, E9 5AB');
  });

  it('does not repeat when the building name already carries the street', () => {
    expect(formatAddress(geo({
      name: 'Wellspring House, 11 Seagull Lane', streetNumber: '11', street: 'Seagull Lane',
      city: 'London',
    }))).toBe('Wellspring House, 11 Seagull Lane, London');
  });

  it('falls back to either half alone', () => {
    expect(formatAddress(geo({ name: '12 Bellenden Road', city: 'London' })))
      .toBe('12 Bellenden Road, London');
    expect(formatAddress(geo({ streetNumber: '12', street: 'Bellenden Road', city: 'London' })))
      .toBe('12 Bellenden Road, London');
  });

  it('still drops empty components rather than leaving stray commas', () => {
    expect(formatAddress(geo({ name: '5 High Street', city: 'Manchester', country: 'UK' })))
      .toBe('5 High Street, Manchester, UK');
  });
});

// Search turns the typed address into coordinates, then reverse-geocodes them
// to show a full address. The reverse lookup snaps to the nearest door the
// map knows: a provider typed "30 Bramble Walk" and could only pick "26
// Bramble Walk", which is what got saved. On the same street, the number the
// provider typed wins.
describe('keepWhatWasTyped', () => {
  it('keeps the typed number when the map snapped to a neighbour', () => {
    const snapped = geo({
      name: '26 Bramble Walk', streetNumber: '26', street: 'Bramble Walk',
      city: 'London', postalCode: 'AB1 2CD',
    });
    expect(formatAddress(keepWhatWasTyped(snapped, '30 Bramble Walk, London, AB1 2CD')))
      .toBe('30 Bramble Walk, London, AB1 2CD');
  });

  it('matches the street whatever the case and apostrophes', () => {
    const snapped = geo({ name: "26 Bramble's Walk", streetNumber: '26', street: "Bramble's Walk", city: 'London' });
    expect(formatAddress(keepWhatWasTyped(snapped, '30a brambles walk london')))
      .toBe("30A Bramble's Walk, London");
  });

  it('adds the typed number when the map had none', () => {
    const bare = geo({ name: 'Bramble Walk', street: 'Bramble Walk', city: 'London' });
    expect(formatAddress(keepWhatWasTyped(bare, '30 Bramble Walk')))
      .toBe('30 Bramble Walk, London');
  });

  it('keeps a flat typed before the number', () => {
    const snapped = geo({ name: '26 Bramble Walk', streetNumber: '26', street: 'Bramble Walk', city: 'London' });
    expect(formatAddress(keepWhatWasTyped(snapped, 'Flat 2, 30 Bramble Walk')))
      .toBe('Flat 2, 30 Bramble Walk, London');
  });

  it('does not repeat a building name the map already has', () => {
    const snapped = geo({ name: 'Wellspring House', streetNumber: '11', street: 'Seagull Lane', city: 'London' });
    expect(formatAddress(keepWhatWasTyped(snapped, 'Wellspring House, 13 Seagull Lane')))
      .toBe('Wellspring House 13 Seagull Lane, London');
  });

  it('keeps the full postcode typed on the same street', () => {
    const snapped = geo({ name: '26 Bramble Walk', streetNumber: '26', street: 'Bramble Walk', city: 'London', postalCode: 'AB1 2CF' });
    expect(formatAddress(keepWhatWasTyped(snapped, '30 Bramble Walk ab12cd')))
      .toBe('30 Bramble Walk, London, AB1 2CD');
  });

  it('fills in a postcode the map only gave half of', () => {
    const vague = geo({ name: 'Bramble Walk', street: 'Bramble Walk', city: 'London', postalCode: 'AB1' });
    expect(keepWhatWasTyped(vague, 'Bramble Walk, AB1 2CD').postalCode).toBe('AB1 2CD');
  });

  it('leaves another street\'s full postcode alone', () => {
    const other = geo({ name: '4 High Road', streetNumber: '4', street: 'High Road', city: 'London', postalCode: 'N22 6BH' });
    expect(keepWhatWasTyped(other, '30 Bramble Walk, AB1 2CD')).toBe(other);
  });

  it('keeps a building name in front', () => {
    const snapped = geo({ name: 'Wellspring House', streetNumber: '11', street: 'Seagull Lane', city: 'London' });
    expect(formatAddress(keepWhatWasTyped(snapped, '13 Seagull Lane')))
      .toBe('Wellspring House 13 Seagull Lane, London');
  });

  it('leaves a result on a different street alone', () => {
    const other = geo({ name: '26 Bramble Walk', streetNumber: '26', street: 'Bramble Walk', city: 'London' });
    expect(keepWhatWasTyped(other, '30 High Road, London')).toBe(other);
  });

  it('does not read a postcode digit as a house number', () => {
    const snapped = geo({ name: '26 Bramble Walk', streetNumber: '26', street: 'Bramble Walk', city: 'London', postalCode: 'AB1 2CD' });
    expect(keepWhatWasTyped(snapped, 'Bramble Walk, AB1 2CD')).toBe(snapped);
  });
});

describe('asUkQuery', () => {
  it('asks for a typed address in the UK, once', () => {
    expect(asUkQuery('30 Bramble Walk, AB1 2CD')).toBe('30 Bramble Walk, AB1 2CD, UK');
    expect(asUkQuery('30 Bramble Walk, London, England')).toBe('30 Bramble Walk, London, England');
  });
});

// "Use what I typed": a flat in a named building with no street number can't
// be matched to a street at all, and the map's nearest door drops the flat.
describe('typedAddressLine', () => {
  it('keeps the words and tidies the postcode', () => {
    expect(typedAddressLine('Flat h linden Court ab12cd')).toBe('Flat h linden Court AB1 2CD');
    expect(typedAddressLine('  Flat H ,  Linden Court,AB1   2cd , ')).toBe('Flat H, Linden Court, AB1 2CD');
  });

  it('offers nothing without a full postcode, which Publish needs', () => {
    expect(typedAddressLine('Flat H Linden Court')).toBeNull();
    expect(typedAddressLine('Flat H Linden Court AB1')).toBeNull();
  });
});
