import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireEvent, render } from '@testing-library/react-native';
import { ProviderPageServices } from '../features/providers/page/ProviderPageServices';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import { samplePageProvider } from '../web/dev/samplePageProvider';

const noop = () => {};

function services() {
  const provider = samplePageProvider('linen');
  const list = (provider.categories['Full Sets'] ?? []).map((service, i) => ({
    ...service,
    description: i === 0 ? 'Short description' : 'A longer description that wraps over several lines on a narrow phone.',
  })) as typeof provider.categories[string];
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
      />
    </GestureHandlerRootView>,
  );
}


it('keeps the Linen description and expansion link centred when the wheel turns', () => {
  const page = services();
  const wrapper = (node: ReturnType<typeof page.getByText>) => {
    let parent = node.parent;
    while (parent && parent.type !== View) parent = parent.parent;
    return StyleSheet.flatten(parent?.props['style']);
  };
  const short = page.getByText('Short description');
  expect(short).toHaveStyle({ textAlign: 'center', minHeight: 48 });
  expect(wrapper(short)).toMatchObject({ alignSelf: 'stretch' });
  fireEvent(page.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  const long = page.getByText(/A longer description/);
  expect(long).toHaveStyle({ textAlign: 'center', minHeight: 48 });
  expect(wrapper(long)).toMatchObject({ alignSelf: 'stretch' });
  const measure = page.getAllByText(/A longer description/, { includeHiddenElements: true })
    .find(node => node.props['onTextLayout']);
  fireEvent(measure!, 'textLayout', { nativeEvent: { lines: [{}, {}, {}] } });
  expect(page.getByText(/see more/i)).toHaveStyle({ textAlign: 'center' });
});
