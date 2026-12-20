import { getDirectoryListingDetail } from '../services/directoryListingService';
import {
  getDirectoryListingDetail as dbGetDirectoryListingDetail,
  getListingDetails as dbGetListingDetails,
  getListingMenu as dbGetListingMenu,
} from '../services/databaseService';

jest.mock('../services/databaseService', () => ({
  getDirectoryListingDetail: jest.fn(),
  getListingDetails: jest.fn(),
  getListingMenu: jest.fn(),
}));

const row = {
  id: 'listing-1',
  display_name: 'Hair by Kele',
  service_category: 'hair',
  location_text: 'Edmonton, North London',
  logo_url: null,
  about_text: null,
  instagram: 'hairbykele',
  website: null,
  custom_service_type: 'Braids',
};

beforeEach(() => {
  jest.resetAllMocks();
  (dbGetDirectoryListingDetail as jest.Mock).mockResolvedValue(row);
  (dbGetListingMenu as jest.Mock).mockResolvedValue(null);
  (dbGetListingDetails as jest.Mock).mockResolvedValue(null);
});

describe('getDirectoryListingDetail', () => {
  it('reads the listing, its menu and its details together', async () => {
    await getDirectoryListingDetail('listing-1');
    expect(dbGetDirectoryListingDetail).toHaveBeenCalledWith('listing-1');
    expect(dbGetListingMenu).toHaveBeenCalledWith('listing-1');
    expect(dbGetListingDetails).toHaveBeenCalledWith('listing-1');
  });

  it('carries their own hours, release rule, hair types and district', async () => {
    (dbGetListingDetails as jest.Mock).mockResolvedValue({
      opening_hours: ['Mon–Sat 10am–6pm', 'Sun closed'],
      slot_release: '15th monthly 7pm',
      hair_types: 'Locs, Braids',
      postcode_district: 'N18',
    });
    const listing = await getDirectoryListingDetail('listing-1');
    expect(listing).toMatchObject({
      hoursInTheirWords: ['Mon–Sat 10am–6pm', 'Sun closed'],
      slotRelease: '15th monthly 7pm',
      hairTypes: 'Locs, Braids',
      postcodeDistrict: 'N18',
    });
  });

  it('leaves every detail blank when none were found', async () => {
    const listing = await getDirectoryListingDetail('listing-1');
    expect(listing).toMatchObject({ hoursInTheirWords: [], slotRelease: null, hairTypes: null, postcodeDistrict: null });
  });

  it('is null when there is no live listing, whatever else was found', async () => {
    (dbGetDirectoryListingDetail as jest.Mock).mockResolvedValue(null);
    (dbGetListingDetails as jest.Mock).mockResolvedValue({ opening_hours: [], slot_release: 'x', hair_types: null, postcode_district: null });
    expect(await getDirectoryListingDetail('listing-1')).toBeNull();
  });

  it('lets a failed details read fail the page, like the others', async () => {
    (dbGetListingDetails as jest.Mock).mockRejectedValue(new Error('boom'));
    await expect(getDirectoryListingDetail('listing-1')).rejects.toThrow('boom');
  });
});
