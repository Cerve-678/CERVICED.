import React, { memo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { tr, trp } from '../../../i18n';
import type { AppTheme as ThemePalette } from '../../../constants/theme';
import type { ListingMenu, ListingMenuService } from '../../../services/directoryListingService';
import {
  listingMenuReadDate,
  listingServiceDuration,
  listingServicePrice,
  type ListingHoursRow,
  type ListingMenuSection,
} from './listingPage';

/** Pieces both listing page designs (see listingPage.ts) are built from. */

const BAKBAK = 'BakbakOne-Regular';
const JURA = 'Jura-VariableFont_wght';
/** Descriptions longer than this fold behind "Read more". */
const DESCRIPTION_FOLD = 70;

export function Kicker({ text, P, style }: { text: string; P: ThemePalette; style?: object }) {
  return <Text style={[styles.kicker, { color: P.sub }, style]}>{text.toUpperCase()}</Text>;
}

function SectionHeader({ title, count, P, countOnly }: { title: string | null; count: number; P: ThemePalette; countOnly: boolean }) {
  if (!title) return null;
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: P.accentText }]}>{title.toUpperCase()}</Text>
      <Text style={[styles.sectionCount, { color: P.sub }]}>
        {countOnly ? String(count) : trp('discover.listingPage.serviceCount', count)}
      </Text>
    </View>
  );
}

const ServiceRow = memo(function ServiceRow({
  service, currency, P, last,
}: { service: ListingMenuService; currency: ListingMenu['currency']; P: ThemePalette; last: boolean }) {
  const [open, setOpen] = useState(false);
  const price = listingServicePrice(service, currency);
  const duration = listingServiceDuration(service.durationMin);
  const description = service.description?.trim() || null;
  const folds = !!description && description.length > DESCRIPTION_FOLD;
  const body = (
    <>
      <View style={styles.serviceTop}>
        <View style={styles.serviceNameCol}>
          <Text style={[styles.serviceName, { color: P.text }]}>{service.name}</Text>
          {duration ? <Text style={[styles.serviceMeta, { color: P.sub }]}>{duration}</Text> : null}
        </View>
        {price ? (
          <View style={styles.priceCol}>
            {service.priceFrom ? <Text style={[styles.priceFrom, { color: P.sub }]}>{tr('discover.listingPage.from')}</Text> : null}
            <Text style={[styles.price, { color: P.text }]}>{price}</Text>
          </View>
        ) : null}
      </View>
      {description && (open || !folds) ? (
        <Text style={[styles.description, { color: P.sub }]}>{description}</Text>
      ) : null}
      {folds && !open ? (
        <Text style={[styles.readMore, { color: P.accentText }]}>{tr('common.readMore')}</Text>
      ) : null}
    </>
  );
  const rowStyle = [styles.serviceRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: P.sep }];
  if (!folds) return <View style={rowStyle}>{body}</View>;
  return (
    <TouchableOpacity
      style={rowStyle}
      onPress={() => setOpen(v => !v)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
    >
      {body}
    </TouchableOpacity>
  );
});

/**
 * The menu in its sections. With `perSection`, each section shows only its
 * first few services and a "+ N more on their page" line that opens their
 * page; without it, every service.
 */
export function MenuSections({
  sections, currency, P, perSection, countOnly = false, onMore,
}: {
  sections: ListingMenuSection[];
  currency: ListingMenu['currency'];
  P: ThemePalette;
  perSection?: number;
  countOnly?: boolean;
  onMore?: (() => void) | undefined;
}) {
  return (
    <>
      {sections.map((section, i) => {
        const shown = perSection ? section.services.slice(0, perSection) : section.services;
        const hidden = section.services.length - shown.length;
        return (
          <View key={section.title ?? `untitled-${i}`} style={styles.section}>
            <SectionHeader title={section.title} count={section.services.length} P={P} countOnly={countOnly} />
            {shown.map((service, j) => (
              <ServiceRow
                key={service.position}
                service={service}
                currency={currency}
                P={P}
                last={j === shown.length - 1}
              />
            ))}
            {hidden > 0 ? (
              <TouchableOpacity onPress={onMore} disabled={!onMore} activeOpacity={0.7} accessibilityRole="link">
                <Text style={[styles.more, { color: P.accentText }]}>
                  {trp('discover.listingPage.moreOnTheirPage', hidden)}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}
    </>
  );
}

export function PriceNote({ readAt, P }: { readAt: string; P: ThemePalette }) {
  const date = listingMenuReadDate(readAt);
  if (!date) return null;
  return <Text style={[styles.priceNote, { color: P.sub }]}>{tr('discover.listingPage.pricesFrom', { date })}</Text>;
}

/** What a listing with no menu does, from its imported specialities. */
export function SpecialityRows({ specialities, P }: { specialities: string[]; P: ThemePalette }) {
  return (
    <>
      {specialities.map((item, i) => (
        <View
          key={item}
          style={[styles.specialityRow, i < specialities.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: P.sep }]}
        >
          <Text style={[styles.serviceName, { color: P.text }]}>{item}</Text>
        </View>
      ))}
    </>
  );
}

export function PricesOnTheirPage({ P }: { P: ThemePalette }) {
  return (
    <View style={[styles.dashedBox, { borderColor: P.border }]}>
      <Text style={[styles.dashedText, { color: P.sub }]}>{tr('discover.listingPage.pricesOnTheirPage')}</Text>
    </View>
  );
}

/** Opening hours as day runs and times, or their own words line by line
 *  (see listingHours); nothing at all when there are none. */
export function OpeningHours({
  hours, P, style,
}: {
  hours: { rows: ListingHoursRow[]; ownWords: string[] };
  P: ThemePalette;
  style?: object;
}) {
  if (hours.rows.length === 0 && hours.ownWords.length === 0) return null;
  return (
    <View style={style}>
      <Kicker text={tr('discover.listingPage.openingHours')} P={P} />
      <View style={styles.hoursGrid}>
        {hours.rows.map(row => (
          <View key={row.days} style={styles.hoursRow}>
            <Text style={[styles.hoursDays, { color: P.sub }]}>{row.days}</Text>
            <Text style={[styles.hoursTimes, { color: P.text }]}>{row.times}</Text>
          </View>
        ))}
        {hours.ownWords.map(line => (
          <Text key={line} style={[styles.detailText, { color: P.text }]}>{line}</Text>
        ))}
      </View>
    </View>
  );
}

/** A titled line in the listing's own words ("When slots open", "Hair types");
 *  nothing at all when they didn't say. */
export function ListingDetail({ title, text, P, style }: { title: string; text: string | null; P: ThemePalette; style?: object }) {
  const words = text?.trim();
  if (!words) return null;
  return (
    <View style={style}>
      <Kicker text={title} P={P} />
      <Text style={[styles.detailText, { color: P.text, marginTop: 6 }]}>{words}</Text>
    </View>
  );
}

/** The add-ons their page offers, with their own price. */
export function AddOns({ addOns, currency, P }: { addOns: ListingMenu['addOns']; currency: ListingMenu['currency']; P: ThemePalette }) {
  if (addOns.length === 0) return null;
  const symbol = currency === 'EUR' ? '€' : '£';
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: P.accentText }]}>{tr('discover.listingPage.addOns').toUpperCase()}</Text>
      </View>
      {addOns.map((addOn, i) => (
        <View key={`${addOn.name ?? ''}-${i}`} style={styles.addOnRow}>
          <Text style={[styles.addOnName, { color: P.text }]}>{addOn.name}</Text>
          {addOn.price != null ? (
            <Text style={[styles.addOnPrice, { color: P.text }]}>
              {addOn.price === 0
                ? tr('discover.listingPage.free')
                : `+${symbol}${Number.isInteger(addOn.price) ? addOn.price : addOn.price.toFixed(2)}`}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function NoticeCard({ text, P, style }: { text: string; P: ThemePalette; style?: object }) {
  return (
    <View style={[styles.noticeCard, { backgroundColor: P.surface, borderColor: P.border }, style]}>
      <Text style={[styles.noticeText, { color: P.sub }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: { fontFamily: BAKBAK, fontSize: 11, letterSpacing: 1.5 },
  section: { marginTop: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 2 },
  sectionTitle: { fontFamily: BAKBAK, fontSize: 11, letterSpacing: 1.5, flexShrink: 1 },
  sectionCount: { fontFamily: JURA, fontWeight: '500', fontSize: 12 },
  serviceRow: { paddingVertical: 12 },
  serviceTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  serviceNameCol: { flex: 1 },
  serviceName: { fontFamily: JURA, fontWeight: '700', fontSize: 14.5, lineHeight: 18 },
  serviceMeta: { fontFamily: JURA, fontWeight: '500', fontSize: 12, marginTop: 2 },
  priceCol: { alignItems: 'flex-end' },
  priceFrom: { fontFamily: JURA, fontWeight: '500', fontSize: 10 },
  price: { fontFamily: BAKBAK, fontSize: 16 },
  description: { fontFamily: JURA, fontWeight: '500', fontSize: 12.5, lineHeight: 18, marginTop: 6 },
  readMore: { fontFamily: JURA, fontWeight: '700', fontSize: 11.5, marginTop: 4 },
  more: { fontFamily: JURA, fontWeight: '700', fontSize: 11.5, marginTop: 2, paddingVertical: 6 },
  priceNote: { fontFamily: JURA, fontWeight: '500', fontSize: 12, lineHeight: 17, marginTop: 10 },
  specialityRow: { paddingVertical: 12 },
  dashedBox: { marginTop: 14, borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, padding: 14 },
  dashedText: { fontFamily: JURA, fontWeight: '500', fontSize: 13.5, lineHeight: 20 },
  hoursGrid: { marginTop: 10, gap: 6 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 14 },
  hoursDays: { fontFamily: JURA, fontWeight: '500', fontSize: 13.5 },
  hoursTimes: { fontFamily: JURA, fontWeight: '700', fontSize: 13.5, textAlign: 'right', flexShrink: 1 },
  detailText: { fontFamily: JURA, fontWeight: '500', fontSize: 14, lineHeight: 20 },
  addOnRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  addOnName: { fontFamily: JURA, fontWeight: '600', fontSize: 14.5, flex: 1 },
  addOnPrice: { fontFamily: BAKBAK, fontSize: 14 },
  noticeCard: { borderWidth: 1, borderRadius: 14, padding: 14 },
  noticeText: { fontFamily: JURA, fontSize: 14, lineHeight: 21 },
});
