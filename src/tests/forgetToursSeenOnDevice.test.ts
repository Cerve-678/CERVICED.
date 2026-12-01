import { forgetToursSeenOnDevice } from '../services/tourService';
import { storage } from '../utils/storage';
import { TOUR_SEEN_PREFIXES, tourSeenKey } from '../utils/storageKeys';

jest.mock('../services/databaseService', () => ({
  getSeenTours: jest.fn(),
  markTourSeen: jest.fn(),
}));

describe('forgetToursSeenOnDevice', () => {
  afterEach(() => jest.restoreAllMocks());

  it("clears every walkthrough's seen flag for that account on this phone", async () => {
    const removeItem = jest.spyOn(storage, 'removeItem').mockResolvedValue();

    await forgetToursSeenOnDevice('owner-1');

    const cleared = removeItem.mock.calls.map(([key]) => key).sort();
    const expected = Object.values(TOUR_SEEN_PREFIXES).map((prefix) => tourSeenKey(prefix, 'owner-1')).sort();
    expect(cleared).toEqual(expected);
  });

  it('carries on past a key that will not clear', async () => {
    const removeItem = jest.spyOn(storage, 'removeItem')
      .mockRejectedValueOnce(new Error('disk'))
      .mockResolvedValue();

    await expect(forgetToursSeenOnDevice('owner-1')).resolves.toBeUndefined();
    expect(removeItem).toHaveBeenCalledTimes(Object.keys(TOUR_SEEN_PREFIXES).length);
  });
});
