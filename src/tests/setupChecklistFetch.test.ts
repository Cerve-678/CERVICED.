import { fetchSetupChecklist } from '../features/providers/setupChecklist';
import * as db from '../services/databaseService';
import type { DbProvider } from '../types/database';

jest.mock('../services/databaseService', () => ({
  getMyProviderProfile: jest.fn(),
  getProviderAvailability: jest.fn(),
  countProviderServices: jest.fn(),
  hasMyProviderGoLiveAddress: jest.fn(),
  getCurrentAccountDetailsPending: jest.fn(),
  countProviderPortfolioItems: jest.fn(),
  countProviderWorkPortfolioItems: jest.fn(),
  getMyProviderTermsText: jest.fn(),
  getProviderSpecialties: jest.fn(),
}));

const mocked = db as jest.Mocked<typeof db>;

beforeEach(() => {
  mocked.getMyProviderProfile.mockResolvedValue({
    id: 'p1', booking_mode: 'cervice', has_gone_live: false, booking_policies: null,
    automation_settings: null, price_bands: [], preferred_contact_methods: ['in_app'],
    booking_window_days: 30, slot_interval_mins: 30, buffer_mins: 0, min_booking_notice_hrs: 0,
  } as unknown as DbProvider);
  mocked.getProviderAvailability.mockResolvedValue([]);
  mocked.countProviderServices.mockResolvedValue(0);
  mocked.hasMyProviderGoLiveAddress.mockResolvedValue(false);
  mocked.getCurrentAccountDetailsPending.mockResolvedValue(false);
  mocked.getMyProviderTermsText.mockResolvedValue('');
  mocked.getProviderSpecialties.mockResolvedValue([]);
});

describe('fetchSetupChecklist', () => {
  it('counts work photos only for the portfolio row, like My Profile', async () => {
    // A salon with venue photos but no photos of their work.
    mocked.countProviderPortfolioItems.mockResolvedValue(3);
    mocked.countProviderWorkPortfolioItems.mockResolvedValue(0);
    const c = await fetchSetupChecklist();
    const portfolio = c?.groups.flatMap(g => g.rows).find(r => r.key === 'portfolio');
    expect(portfolio?.done).toBe(false);
  });
});
