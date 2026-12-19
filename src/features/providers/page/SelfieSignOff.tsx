import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useTranslation, tr } from '../../../i18n';
import { accentOnSheet, isDarkColor } from '../../../constants/providerThemes';
import { sheetInk, type PageStylePalette } from '../ProfilePageStyle';

import { withScriptRoom } from '../heroes/scriptRoom';
/**
 * The handle out of however it was typed: "mia", "@mia" or a profile link.
 * Anything else, such as a Linktree link, gives no handle rather than being
 * printed large as "@https://…".
 */
export function instagramHandle(raw: string): string {
  const trimmed = raw.trim();
  const fromLink = trimmed.match(/instagram\.com\/([^/?#\s]+)/i)?.[1];
  const handle = (fromLink ?? trimmed).replace(/^@+/, '');
  return /[/:\s]/.test(handle) ? '' : handle;
}

/**
 * Outline's optional foot (owner, 2026-12-08, from the lash artist booking
 * site): up to two of their photos in tilted phones, a thank-you, "Tag me to
 * be featured" and their Instagram handle. It always ends the page.
 */
export function SelfieSignOff({
  photos,
  instagram,
  palette,
}: {
  photos: readonly string[];
  instagram: string;
  palette: PageStylePalette;
}) {
  useTranslation();
  const ink = sheetInk(palette.background);
  const accent = accentOnSheet(palette.accent, palette.background, 3);
  const handle = instagramHandle(instagram);
  const shown = photos.slice(0, 2);
  const frame = isDarkColor(palette.background) ? '#F2EDEA' : '#141012';
  return (
    <View style={[styles.wrap, shown.length === 0 && styles.wrapCentred]}>
      {shown.length > 0 ? (
        <View style={styles.phones}>
          {shown.map((uri, index) => (
            <View
              key={uri}
              testID="selfie-photo"
              style={[styles.phone, { borderColor: frame }, index === 0 ? styles.phoneBack : styles.phoneFront]}
            >
              <Image source={{ uri }} style={styles.photo} fadeDuration={0} resizeMode="cover" />
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.words}>
        <Text style={[styles.thanks, { color: ink.text }]}>{tr('discover.page.selfieThanks')}</Text>
        <Text style={[styles.tag, { color: ink.text }]}>{tr('discover.page.selfieTag')}</Text>
        <Text style={withScriptRoom([styles.love, { color: accent }])}>{tr('discover.page.selfieLove')}</Text>
        {handle ? <Text style={[styles.handle, { color: ink.sub }]}>{`@${handle}`}</Text> : null}
      </View>
    </View>
  );
}

const PHONE_W = 56;
const PHONE_H = 108;

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, marginBottom: 24 },
  wrapCentred: { justifyContent: 'center' },
  phones: { width: PHONE_W * 2 - 6, height: PHONE_H + 14, marginLeft: 8 },
  phone: { position: 'absolute', width: PHONE_W, height: PHONE_H, borderRadius: 14, borderWidth: 3, overflow: 'hidden' },
  phoneBack: { left: 0, top: 8, transform: [{ rotate: '-10deg' }] },
  phoneFront: { left: PHONE_W - 12, top: 0, transform: [{ rotate: '6deg' }] },
  photo: { width: '100%', height: '100%' },
  words: { flex: 1, alignItems: 'center' },
  thanks: { fontFamily: 'Jost-Light', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center' },
  tag: { fontFamily: 'LeagueGothic-Regular', fontSize: 30, lineHeight: 34, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center', marginTop: 4 },
  love: { fontFamily: 'MrsSaintDelafield-Regular', fontSize: 32, lineHeight: 42, textAlign: 'center' },
  handle: { fontFamily: 'Jost-Light', fontSize: 12, letterSpacing: 1, marginTop: 2 },
});
