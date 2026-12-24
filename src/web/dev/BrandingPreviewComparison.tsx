/**
 * Developer-only: Branding's Preview (ProfileStylePreview) beside the real
 * page (the shared page the profile and the website draw), for the same
 * sample provider in each page style, so the places the Preview has drifted
 * from the page are easy to see. Open /_dev/branding-preview in a development
 * build; ?from=20&count=3 shows a slice, ?only=glaze,reel picks styles,
 * ?photos=1 gives both a photo of them, numbered work photos and picks. Not
 * reachable on the live site (parseSitePath only allows it when __DEV__).
 */
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProfileStylePreview, type PreviewContent } from '../../features/providers/ProfileStylePreview';
import { heroLabelsFrom, previewDetailsFrom } from '../../features/providers/previewContent';
import { serviceDurationToMinutes } from '../../services/providerRegistrationService';
import { PAGE_STYLES, type PageStyle } from '../../constants/pageStyles';
import { DEFAULT_PROVIDER_FONT } from '../../constants/providerFonts';
import { resolveProviderTheme } from '../../constants/providerThemes';
import { SAMPLE_OPENING_HOURS, SAMPLE_PHOTO_PICKS, SAMPLE_PORTRAIT, SAMPLE_WORK_PHOTOS, samplePageProvider, withServicePhotos } from './samplePageProvider';

/** Both pages are drawn at phone width and this tall, then shrunk by SCALE. */
const PAGE_WIDTH = 430;
/** How much of each page to draw; ?height=3200 reaches the foot. */
const DEFAULT_PAGE_HEIGHT = 1400;

export function BrandingPreviewComparison() {
  const params = new URLSearchParams(window.location.search);
  const from = Number(params.get('from') ?? 0) || 0;
  const count = Number(params.get('count') ?? 3) || 3;
  const scale = Number(params.get('scale') ?? 0.65) || 0.65;
  const only = params.get('only')?.split(',') ?? null;
  const height = Number(params.get('height') ?? DEFAULT_PAGE_HEIGHT) || DEFAULT_PAGE_HEIGHT;
  const photos = params.get('photos') === '1';
  const styles = only ? PAGE_STYLES.filter(s => only.includes(s.key)) : PAGE_STYLES.slice(from, from + count);

  return (
    <SafeAreaProvider>
      <ScrollView style={s.root} contentContainerStyle={s.content}>
        {styles.map(style => <Pair key={style.key} style={style} scale={scale} height={height} photos={photos} />)}
      </ScrollView>
    </SafeAreaProvider>
  );
}

function Pair({ style, scale, height, photos }: { style: PageStyle; scale: number; height: number; photos: boolean }) {
  const provider = useMemo(() => (photos ? withServicePhotos(samplePageProvider(style.key)) : samplePageProvider(style.key)), [style.key, photos]);
  const theme = resolveProviderTheme(provider.profileTheme);
  const labels = heroLabelsFrom({ serviceCategories: provider.serviceTypes, location: provider.location, businessType: provider.businessType });
  const content = useMemo<PreviewContent>(() => {
    const servicesByCategory = Object.fromEntries(Object.entries(provider.categories).map(([category, list]) => [
      category,
      list.map(service => ({ name: service.name, minutes: serviceDurationToMinutes(service.duration), price: service.price, imageUri: typeof service.image === 'string' ? service.image : null })),
    ]));
    const categories = Object.keys(servicesByCategory);
    const categoryTypes = Object.fromEntries(Object.entries(provider.categoriesByType).flatMap(([type, byCategory]) => Object.keys(byCategory).map(category => [category, type])));
    return { about: provider.aboutText, categories, services: categories[0] ? servicesByCategory[categories[0]]!.slice(0, 2) : [], servicesByCategory, serviceTypes: provider.serviceTypes, categoryTypes };
  }, [provider]);
  // The same ways in the real page beside it is given (PageStylePreview).
  const details = useMemo(() => ({
    ...previewDetailsFrom(provider),
    contact: {
      location: provider.location, locationMapUrl: null, phone: '', whatsapp: '', email: '',
      instagram: provider.instagram, website: '', tiktok: provider.tiktok,
    },
  }), [provider]);
  const box = { width: PAGE_WIDTH * scale, height: height * scale };
  const inner = { width: PAGE_WIDTH, height: height, transform: [{ scale }], transformOrigin: 'top left' } as const;

  return (
    <View style={s.pair}>
      <Text style={s.title}>{style.name} · {style.key} — Preview | Page</Text>
      <View style={s.row}>
        <View style={[s.box, box]}>
          <View style={inner}>
            <ProfileStylePreview
              themeKey={provider.profileTheme}
              gradient={provider.hasCustomGradient ? provider.gradient : [theme.hero, theme.bg]}
              accent={provider.accentColor ?? theme.accent}
              backgroundImage={null}
              brandFont={provider.brandFont ?? DEFAULT_PROVIDER_FONT}
              name={provider.displayName}
              logoUri={null}
              logoFraming={null}
              metaLabels={labels.metaLabels}
              pillLabels={labels.pillLabels}
              kicker={labels.kicker}
              location={labels.location}
              content={content}
              rating={provider.rating ? String(provider.rating) : '0'}
              portfolio={photos ? SAMPLE_WORK_PHOTOS : []}
              portraitUri={photos ? SAMPLE_PORTRAIT : null}
              photoPicks={photos ? SAMPLE_PHOTO_PICKS : null}
              details={details}
              openingHours={SAMPLE_OPENING_HOURS}
            />
          </View>
        </View>
        <View style={[s.box, box]}>
          {React.createElement('iframe', {
            src: `/_dev/page-styles?style=${style.key}&bare=1${photos ? '&photos=1' : ''}`,
            style: { width: PAGE_WIDTH, height: height, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left' },
          })}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#E9E4DE' },
  content: { padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  pair: { gap: 4 },
  title: { fontSize: 13, fontWeight: '600', color: '#3A2A22' },
  row: { flexDirection: 'row', gap: 6 },
  box: { overflow: 'hidden', backgroundColor: '#FFFFFF' },
});
