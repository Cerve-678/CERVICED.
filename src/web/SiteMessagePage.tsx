/**
 * A plain one-message page in the website's own look: the CERVICED wordmark,
 * a line and a way back to the home page. Used for an address the site
 * doesn't have. Colours: siteTheme.ts.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSiteColours } from './siteTheme';
import { useBrowserChromeColour } from './browserChrome';

export function SiteMessagePage({ title, body }: { title: string; body: string }) {
  const colours = useSiteColours();
  useBrowserChromeColour(colours.bg, colours.isDark);

  return (
    <View style={[styles.root, { backgroundColor: colours.bg }]}>
      <Text style={[styles.wordmark, { color: colours.text }]}>CERVICED</Text>
      <Text style={[styles.title, { color: colours.text }]} accessibilityRole="header">{title}</Text>
      <Text style={[styles.body, { color: colours.sub }]}>{body}</Text>
      <TouchableOpacity
        accessibilityRole="link"
        onPress={() => window.location.assign('/')}
        style={[styles.button, { backgroundColor: colours.button }]}
        activeOpacity={0.8}
      >
        <Text style={[styles.buttonText, { color: colours.onButton }]}>Go to the home page</Text>
      </TouchableOpacity>
    </View>
  );
}

/** Shown only past this, so a quick load goes straight to the page. */
const SPINNER_DELAY_MS = 600;

/**
 * While a page loads: the site's background and nothing else, then a small
 * spinner if it's slow. A full message page here ("Loading profile" with a
 * home-page button) flashed up for a moment before every provider page.
 */
export function SiteLoadingPage({ label }: { label: string }) {
  const colours = useSiteColours();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SPINNER_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View style={[styles.root, { backgroundColor: colours.bg }]} accessibilityLabel={label} accessibilityRole="progressbar">
      {slow ? <ActivityIndicator color={colours.sub} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  wordmark: { fontFamily: 'BakbakOne-Regular', fontSize: 22, letterSpacing: 1.76, marginBottom: 32 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 26, textAlign: 'center', marginBottom: 10 },
  body: { fontFamily: 'Jura-VariableFont_wght', fontSize: 16, lineHeight: 24, textAlign: 'center', maxWidth: 420, marginBottom: 28 },
  button: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  buttonText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
});
