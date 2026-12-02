import fs from 'fs';
import path from 'path';
import { GO_LIVE_CARD_DROPS_AT_PERCENT, goLiveCardLeads } from '../features/providers/goLiveStatus';

describe('where the Profile dashboard puts the go-live card', () => {
  it('drops to the bottom once a live provider is 80% set up', () => {
    expect(GO_LIVE_CARD_DROPS_AT_PERCENT).toBe(80);
    expect(goLiveCardLeads(79, true)).toBe(true);
    expect(goLiveCardLeads(80, true)).toBe(false);
    expect(goLiveCardLeads(100, true)).toBe(false);
  });

  it("stays on top while clients can't book them, however far along", () => {
    expect(goLiveCardLeads(90, false)).toBe(true);
    expect(goLiveCardLeads(100, false)).toBe(true);
  });
});

describe("Today's leading card on the Profile dashboard (owner, 2026-12-02)", () => {
  it('sits above the go-live card, even while that card leads', () => {
    const source = fs.readFileSync(path.join(__dirname, '../screens/provider/ProviderMyProfileScreen.tsx'), 'utf8');
    const today = source.indexOf('{cardsOnTop ? todayBookingCards : todaySummaryCard}');
    const setupOnTop = source.indexOf('{statusLeads ? statusSection : null}');
    expect(today).toBeGreaterThan(-1);
    expect(setupOnTop).toBeGreaterThan(today);
  });
});
