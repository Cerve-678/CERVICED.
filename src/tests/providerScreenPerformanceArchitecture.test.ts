import fs from 'fs';
import path from 'path';
import { readDatabaseLayer } from './databaseLayerSource';

const readProviderScreen = (name: string): string =>
  fs.readFileSync(
    path.join(__dirname, '..', 'screens', 'provider', `${name}.tsx`),
    'utf8',
  );

describe('provider screen performance contracts', () => {
  it('does not duplicate Home, Inbox, or Analytics loads on mount and focus', () => {
    const home = readProviderScreen('ProviderHomeScreen');
    const inbox = readProviderScreen('ProviderInboxScreen');
    const analytics = readProviderScreen('ProviderAnalyticsScreen');

    expect(home).not.toContain('useEffect(() => { loadBookings(true); }');
    expect(inbox).not.toContain(
      'Promise.all([fetchBookings(), fetchConversations()]).finally(() => setLoading(false))',
    );
    expect(analytics).not.toContain('getProviderBookings(Infinity),');
    expect(analytics).toContain("range === 'all' ? Infinity : 210");
    expect(analytics).toContain("navigation.navigate('Payments')");
    expect(analytics).not.toContain("navigation.navigate('Clientele')");
    // The calendar waits for Auth's provider-id lookup, then uses that id for
    // bookings instead of making a serial profile lookup first.
    expect(home).toContain("myProviderIdStatus === 'pending'");
    expect(home).toContain('hasMyProviderGoLiveAddress(profile.id)');
  });

  it('loads Provider My Services once per focus, reusing the provider row it fetched', () => {
    const source = readProviderScreen('ProviderMyProfileScreen');

    // One focus effect keyed on the user, not on any piece of view state.
    expect(source).toContain('}, [user?.id])');

    // The provider row is read ONCE, then shared with the registration
    // reconstruction and every downstream consumer. Re-resolving it per
    // consumer is what made this screen read the same row several times.
    expect(source.match(/getMyProviderProfile\(\)/g)).toHaveLength(1);
    expect(source).toContain('loadProviderFromSupabase(user.id, profile)');

    // The top of the page paints from that row alone, not after the
    // image-heavy services read the registration record also makes.
    expect(source).toContain('setProviderData(providerRowToRegistrationData(profile))');
    expect(source.indexOf('setProviderData(providerRowToRegistrationData(profile))')).toBeLessThan(
      source.indexOf('loadProviderFromSupabase(user.id, profile)'),
    );

    // Below-the-fold reads wait for the first wave (or a cap), so they don't
    // compete with what's on screen when the page opens.
    expect(source).toContain('Promise.allSettled(firstWave).then(startLowerSections)');
    expect(source).toContain('setTimeout(startLowerSections, LOWER_SECTIONS_MAX_WAIT_MS)');
    const lowerSections = source.slice(source.indexOf('const startLowerSections = () =>'));
    expect(lowerSections).toContain('getMyServiceCatalogue(profile.id)');
    expect(lowerSections).toContain('AvailabilityService.getAvailabilitySummary(profile.id');
    expect(source).not.toContain('getProviderIdForUserId');
    expect(source).toContain('getMyServiceCatalogue(profile.id)');
    expect(source).toContain('getProviderReviews(profile.id, { limit: 20 })');
    expect(source).toContain('fetchGoLiveStatus(profile)');
    expect(source).toContain('includeExtendedSearch: false');
  });

  it('manages the service catalogue in place rather than linking to the big form', () => {
    const source = readProviderScreen('ProviderMyProfileScreen');

    // The whole point of the screen: per-service writes, not
    // replaceProviderServiceCatalog via InfoRegScreen's document save.
    expect(source).toContain('createMyService(');
    expect(source).toContain('updateMyService(');
    expect(source).toContain('setMyServiceActive(');
    expect(source).not.toContain('replaceProviderServiceCatalog');

    // Hiding, never deleting: a service row is referenced by every booking
    // ever made from it, so a delete would orphan the provider's history.
    expect(source).not.toContain('deleteMyService');

    // Portfolio is managed here too.
    expect(source).toContain('addPortfolioItem(');
    expect(source).toContain('deletePortfolioItem(');
  });

  it("writes a service's visibility with its other fields, and never on create", () => {
    const sheet = fs.readFileSync(
      path.join(__dirname, '..', 'features', 'providers', 'ServiceEditorSheet.tsx'),
      'utf8',
    );
    const db = readDatabaseLayer();

    // The editor only offers visibility when editing. A new service always
    // starts on the menu, so its draft must not carry an isActive at all.
    expect(sheet).toContain('...(isNew ? {} : { isActive: value.isActive })');

    // One UPDATE, not a second setMyServiceActive call after it: otherwise a
    // failed edit could still flip whether clients can see the service.
    expect(db).toContain(
      '...(draft.isActive === undefined ? {} : { is_active: draft.isActive })',
    );
  });

  it('keeps Provider My Services on one go-live source of truth', () => {
    const source = readProviderScreen('ProviderMyProfileScreen');

    // Status comes from the shared module, never from a locally-invented
    // readiness score. A second checklist here is what let the old "Profile
    // Health 5/7" card contradict the database's own has_gone_live.
    expect(source).toContain("from '../../features/providers/goLiveStatus'");
    expect(source).not.toContain('profileReadiness');

    // The client-view replica is gone. InfoRegScreen's PREVIEW modal is where
    // a provider sees what clients see.
    expect(source).not.toContain('<ProviderPortfolioSection');
    expect(source).not.toContain('<CategoryTabPill');
    expect(source).not.toContain('<SlidingTabs');
  });

  it('keeps provider booking realtime access behind databaseService', () => {
    const source = readProviderScreen('ProviderHomeScreen');

    expect(source).not.toContain("from '../../lib/supabase'");
    expect(source).toContain('subscribeToProviderBookingChanges(');
  });

  it('does not duplicate booking-history loads or hydrate inbox rows for a badge', () => {
    const source = readProviderScreen('ProviderBookingHistoryScreen');

    expect(source).not.toContain('getProviderConversations()');
    expect(source).toContain('getProviderUnreadConversationCount()');
    expect(source).not.toContain(
      'Promise.all([fetchBookings(), fetchWaitlist(), fetchUnreadMessages()]).finally(() => setLoading(false))',
    );
  });

  it('uses live modal insets and provider-purple in-progress actions', () => {
    const clientele = readProviderScreen('ProviderClienteleScreen');
    const detail = readProviderScreen('ProviderBookingDetailScreen');

    expect(clientele).toContain('const bottomSafeGap = useSystemBottomInset() + 16');
    expect(clientele).toContain('contentContainerStyle={[anSt.scroll, { paddingBottom: bottomSafeGap }]}');
    expect(clientele).not.toContain('marginBottom: BOTTOM_SAFE_GAP');
    expect(detail).toContain("const PROVIDER_IN_PROGRESS_PURPLE = '#7B2FBE'");
    expect(detail).toContain("color={P.accent} label={tr('providerBookings.detail.action.complete')}");
    // The detail's sheets are PopSheets, which pad by the live system inset.
    const popSheet = fs.readFileSync(path.join(__dirname, '..', 'components', 'PopSheet.tsx'), 'utf8');
    expect(detail).toContain('<PopSheet visible={showInitRescheduleModal}');
    expect(popSheet).toContain('const bottomInset = useSystemBottomInset();');
    expect(popSheet).toContain('paddingBottom: bottomInset + 20');
    expect(detail).not.toContain('styles.modalOverlay, { paddingBottom:');
    expect(detail).not.toContain('styles.pickerModalWrap, { paddingBottom:');
    expect(clientele).not.toContain('anSt.pickerModalWrap, { paddingBottom:');
  });
});
