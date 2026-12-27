// "Previously booked" on the service cards (owner, 2026-12-27: "just a tag in
// the service card"). The menu is drawn ~40 different ways across the page
// styles, so every style is checked, not a sample.
import React from 'react';
import { render } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ProviderPageServices } from '../features/providers/page/ProviderPageServices';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import { samplePageProvider } from '../web/dev/samplePageProvider';
import { PAGE_STYLES, type PageStyleKey } from '../constants/pageStyles';

const noop = () => {};

function menu(style: PageStyleKey, previouslyBookedServiceIds?: ReadonlySet<string>) {
  const provider = samplePageProvider(style);
  const list = provider.categories['Full Sets'] ?? [];
  return render(
    <GestureHandlerRootView>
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
      previouslyBookedServiceIds={previouslyBookedServiceIds}
    />
    </GestureHandlerRootView>,
  );
}

describe('Previously booked tag', () => {
  // The first service: every style shows it, the deck and turning-photo styles too.
  const firstId = samplePageProvider('classic').categories['Full Sets']![0]!.dbId;

  it.each(PAGE_STYLES.map(s => s.key))('%s tags the treatment from the last visit, and only that one', (style) => {
    expect(menu(style, new Set([firstId])).queryAllByText('PREVIOUSLY BOOKED')).toHaveLength(1);
  });

  it('shows no tag when nothing was booked before', () => {
    expect(menu('classic').queryAllByText('PREVIOUSLY BOOKED')).toHaveLength(0);
    expect(menu('classic', new Set()).queryAllByText('PREVIOUSLY BOOKED')).toHaveLength(0);
  });
});
