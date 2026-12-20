// After Dark's services, two across. The owner, 2026-12-20: the service text in
// a row "kind of drops a bit". A service with several photos had its dots under
// the arch, pushing its words below the next card's, and a longer name pushed
// its price and BOOK down.
import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { ProviderPageServices } from '../features/providers/page/ProviderPageServices';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import { samplePageProvider } from '../web/dev/samplePageProvider';

const noop = () => {};

function services() {
  const provider = samplePageProvider('afterDark');
  const list = (provider.categories['Full Sets'] ?? []).map((service, i) => ({
    ...service,
    images: i === 0 ? [{ uri: 'https://x.test/1.jpg' }, { uri: 'https://x.test/2.jpg' }] : [{ uri: 'https://x.test/3.jpg' }],
  })) as typeof provider.categories[string];
  return render(
    <ProviderPageServices
      provider={provider}
      palette={buildProviderPagePalette(provider)}
      services={list}
      showAll={null}
      selectedServiceType="LASHES"
      serviceCountsByType={{ LASHES: 2 }}
      onSelectServiceType={noop}
      categoryNames={['Full Sets']}
      selectedCategory="Full Sets"
      onSelectCategory={noop}
      listWidth={350}
      onListWidth={noop}
      expandedServiceIds={new Set()}
      onToggleExpanded={noop}
      onOpenImages={noop}
      canBook
      takingBookings
      serviceFullyBooked={{}}
      serviceNearTermAvailability={{}}
      onBook={noop}
      selectMode={false}
      onToggleSelectMode={noop}
      selectedServiceIds={new Set()}
      addOnsBySelectedService={{}}
      onToggleServiceSelected={noop}
      onEditAddOns={noop}
      waitlistPlaces={{}}
      onOpenHeldPlace={noop}
      onOpenWaitlistPlace={noop}
      onJoinWaitlist={noop}
    />,
  );
}

describe("After Dark's services, two across", () => {
  it('keeps the photo dots out of the way of the words under them', () => {
    const dots = services().getAllByTestId('photo-dots');
    expect(dots).toHaveLength(1);
    expect(StyleSheet.flatten(dots[0]!.props['style'])).toMatchObject({ position: 'absolute' });
  });

  it('sets the length and price at the foot of the card, level across the row', () => {
    const root = services();
    for (const line of ['1H 30MIN · £55', '1H 45MIN · £65']) {
      let node = root.getByText(line).parent;
      while (node && StyleSheet.flatten(node.props['style'])?.marginTop !== 'auto') node = node.parent;
      expect(node).toBeTruthy();
    }
  });
});
