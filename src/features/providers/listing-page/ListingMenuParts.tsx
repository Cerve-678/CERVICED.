import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '../../../i18n';
import type { AppTheme as ThemePalette } from '../../../constants/theme';
import { listingMenuReadDate, type ListingHoursRow } from './listingPage';

/** Pieces the listing page (TicketDesign) is built from. */

const BAKBAK = 'BakbakOne-Regular';
const JURA = 'Jura-VariableFont_wght';

function Kicker({ text, P, style }: { text: string; P: ThemePalette; style?: object }) {
  return <Text style={[styles.kicker, { color: P.sub }, style]}>{text.toUpperCase()}</Text>;
}

export function PriceNote({ readAt, P }: { readAt: string; P: ThemePalette }) {
  const date = listingMenuReadDate(readAt);
  if (!date) return null;
  return <Text style={[styles.priceNote, { color: P.sub }]}>{tr('discover.listingPage.pricesFrom', { date })}</Text>;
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

const styles = StyleSheet.create({
  kicker: { fontFamily: BAKBAK, fontSize: 11, letterSpacing: 1.5 },
  priceNote: { fontFamily: JURA, fontWeight: '500', fontSize: 12, lineHeight: 17, marginTop: 10 },
  dashedBox: { marginTop: 14, borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, padding: 14 },
  dashedText: { fontFamily: JURA, fontWeight: '500', fontSize: 13.5, lineHeight: 20 },
  hoursGrid: { marginTop: 10, gap: 6 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 14 },
  hoursDays: { fontFamily: JURA, fontWeight: '500', fontSize: 13.5 },
  hoursTimes: { fontFamily: JURA, fontWeight: '700', fontSize: 13.5, textAlign: 'right', flexShrink: 1 },
  detailText: { fontFamily: JURA, fontWeight: '500', fontSize: 14, lineHeight: 20 },
});
