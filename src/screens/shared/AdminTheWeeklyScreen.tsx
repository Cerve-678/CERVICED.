import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemedBackground } from '../../components/ThemedBackground';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { useAppDialog } from '../../components/AppDialog';
import {
  getAdminTheWeekly,
  saveAdminTheWeekly,
  sendTheWeeklyPreview,
  TheWeeklyRefused,
  type AdminTheWeekly,
  type TheWeeklyPhoto,
  type TheWeeklyPicks,
  type TheWeeklyProvider,
} from '../../services/databaseService';
import { formatShortDate } from '../../utils/dateUtils';
import { logger } from '../../utils/logger';

// ── The Weekly (admin) ─────────────────────────────────────────────────────
// Pick what goes in a week's email: the look of the week, up to three more
// looks and up to two new artists, from live providers only. "Send me a
// preview" saves the picks and emails the result to you alone. Sending to
// clients isn't built yet (LEGAL-COMPLIANCE-NOTES §35).
// Internal tool, so its copy is English only.

type Palette = ReturnType<typeof useTheme>['palette'];

const MAX_LOOKS = 3;
const MAX_NEW = 2;

/** The Monday of the week `weeksAhead` from now (0 = this week), as YYYY-MM-DD in the phone's own calendar. */
function mondayOf(weeksAhead: number): string {
  const d = new Date();
  const back = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - back + weeksAhead * 7);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A database guard's own words (P0001) are written to be shown; anything else isn't. */
function shownReason(err: unknown): string {
  if (err instanceof TheWeeklyRefused) return err.message;
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === 'P0001' && e.message) return e.message;
  return 'Please try again in a moment.';
}

export default function AdminTheWeeklyScreen({ navigation }: any) {
  const { isDarkMode, palette: P } = useTheme();
  const insets = useSafeAreaInsets();
  const { showAlert, DialogHost } = useAppDialog();
  const [weeksAhead, setWeeksAhead] = useState<0 | 1>(1);
  const weekOf = useMemo(() => mondayOf(weeksAhead), [weeksAhead]);
  const [data, setData] = useState<AdminTheWeekly | null>(null);
  const [picks, setPicks] = useState<TheWeeklyPicks>({ heroItemId: null, lookItemIds: [], newProviderIds: [] });
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<'save' | 'preview' | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    setData(null);
    try {
      const next = await getAdminTheWeekly(weekOf);
      setData(next);
      setPicks(next.picks);
    } catch (err) {
      logger.error('[AdminTheWeekly] failed to load:', err);
      setLoadError(true);
    }
  }, [weekOf]);

  useEffect(() => { void load(); }, [load]);

  const pickHero = useCallback((id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setPicks((p) => ({ ...p, heroItemId: p.heroItemId === id ? null : id }));
  }, []);

  const toggleLook = useCallback((id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setPicks((p) => {
      if (p.lookItemIds.includes(id)) return { ...p, lookItemIds: p.lookItemIds.filter((x) => x !== id) };
      if (p.lookItemIds.length >= MAX_LOOKS) return p;
      return { ...p, lookItemIds: [...p.lookItemIds, id] };
    });
  }, []);

  const toggleNew = useCallback((id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setPicks((p) => {
      if (p.newProviderIds.includes(id)) return { ...p, newProviderIds: p.newProviderIds.filter((x) => x !== id) };
      if (p.newProviderIds.length >= MAX_NEW) return p;
      return { ...p, newProviderIds: [...p.newProviderIds, id] };
    });
  }, []);

  const save = useCallback(async (then: 'save' | 'preview') => {
    setBusy(then);
    try {
      await saveAdminTheWeekly(weekOf, picks);
      if (then === 'preview') {
        const to = await sendTheWeeklyPreview(weekOf);
        showAlert('Preview sent', `It's on its way to ${to}. Only you get it.`, 'center');
      } else {
        showAlert('Saved', 'Your picks for this week are saved.', 'center');
      }
    } catch (err) {
      logger.error(`[AdminTheWeekly] ${then} failed:`, err);
      showAlert(then === 'preview' ? "Couldn't send the preview" : "Couldn't save", shownReason(err), 'center');
    } finally {
      setBusy(null);
    }
  }, [weekOf, picks, showAlert]);

  return (
    <ThemedBackground style={{ flex: 1 }}>
      <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40, paddingHorizontal: 20 }}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={[styles.backArrow, { color: P.text }]}>{'←'}</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: P.text }]}>THE WEEKLY</Text>
        <Text style={[styles.subtitle, { color: P.sub }]}>
          Pick what goes in the week's email, from live pages only. Send yourself a preview to see it in your inbox. Nothing goes to clients yet.
        </Text>

        <View style={styles.weekRow}>
          {([0, 1] as const).map((w) => {
            const on = weeksAhead === w;
            return (
              <TouchableOpacity
                key={w}
                onPress={() => { Haptics.selectionAsync().catch(() => {}); setWeeksAhead(w); }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.weekPill, { borderColor: on ? P.text : P.border, backgroundColor: on ? P.text : 'transparent' }]}
              >
                <Text style={[styles.link, { color: on ? P.bg : P.text }]}>
                  {w === 0 ? 'THIS WEEK' : 'NEXT WEEK'} · {formatShortDate(mondayOf(w)).toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {!data && !loadError && <ActivityIndicator color={P.accent} style={{ marginTop: 24 }} />}
        {loadError && (
          <View style={[styles.card, { backgroundColor: P.card, borderColor: P.border }]}>
            <Text style={[styles.body, { color: P.text }]}>Couldn't load the picks.</Text>
            <TouchableOpacity onPress={() => void load()} activeOpacity={0.7} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={[styles.link, { color: P.accentText }]}>TRY AGAIN</Text>
            </TouchableOpacity>
          </View>
        )}

        {data && (
          <>
            <Section P={P} title="LOOK OF THE WEEK" hint="The big photo at the top. Tap one.">
              <PhotoRow P={P} photos={data.photos} isOn={(id) => picks.heroItemId === id} onPress={pickHero} />
            </Section>
            <Section P={P} title={`THREE MORE TO SAVE · ${picks.lookItemIds.length}/${MAX_LOOKS}`} hint="Smaller photos under it.">
              <PhotoRow
                P={P}
                photos={data.photos}
                isOn={(id) => picks.lookItemIds.includes(id)}
                badge={(id) => { const i = picks.lookItemIds.indexOf(id); return i >= 0 ? String(i + 1) : null; }}
                onPress={toggleLook}
              />
            </Section>
            <Section P={P} title={`NEW ON CERVICED · ${picks.newProviderIds.length}/${MAX_NEW}`} hint="Newest pages first.">
              {data.providers.map((p) => (
                <ProviderRow key={p.id} P={P} provider={p} on={picks.newProviderIds.includes(p.id)} onPress={toggleNew} />
              ))}
            </Section>
            <Text style={[styles.small, { color: P.sub, marginTop: 4 }]}>
              Each reader also gets their own "you're due" (only if they have maintenance reminders on) and "free this week" for artists they've booked. The preview shows yours.
            </Text>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: P.text, opacity: busy ? 0.6 : 1 }]}
              disabled={busy !== null || !picks.heroItemId}
              onPress={() => void save('preview')}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              {busy === 'preview'
                ? <ActivityIndicator color={P.bg} />
                : <Text style={[styles.link, { color: P.bg }]}>{picks.heroItemId ? 'SEND ME A PREVIEW' : 'PICK THE LOOK OF THE WEEK FIRST'}</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: P.border }]}
              disabled={busy !== null}
              onPress={() => void save('save')}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              {busy === 'save' ? <ActivityIndicator color={P.text} /> : <Text style={[styles.link, { color: P.text }]}>SAVE</Text>}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
      <DialogHost />
    </ThemedBackground>
  );
}

function Section({ P, title, hint, children }: { P: Palette; title: string; hint: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 22 }}>
      <Text style={[styles.name, { color: P.text }]}>{title}</Text>
      <Text style={[styles.small, { color: P.sub, marginBottom: 10 }]}>{hint}</Text>
      {children}
    </View>
  );
}

function PhotoRow({ P, photos, isOn, badge, onPress }: {
  P: Palette;
  photos: TheWeeklyPhoto[];
  isOn: (id: string) => boolean;
  badge?: (id: string) => string | null;
  onPress: (id: string) => void;
}) {
  if (!photos.length) return <Text style={[styles.body, { color: P.sub }]}>No photos on live pages yet.</Text>;
  return (
    <FlatList
      horizontal
      data={photos}
      keyExtractor={(p) => p.id}
      showsHorizontalScrollIndicator={false}
      initialNumToRender={8}
      contentContainerStyle={{ gap: 8 }}
      renderItem={({ item }) => {
        const on = isOn(item.id);
        const mark = badge?.(item.id) ?? (on ? '✓' : null);
        return (
          <TouchableOpacity
            onPress={() => onPress(item.id)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${item.caption ?? 'Photo'} by ${item.providerName}`}
            style={{ width: 96 }}
          >
            <Image
              source={{ uri: item.imageUrl }}
              fadeDuration={0}
              style={[styles.thumb, { borderColor: on ? P.text : 'transparent', backgroundColor: P.card }]}
            />
            {mark && (
              <View style={[styles.badge, { backgroundColor: P.text }]}>
                <Text style={[styles.badgeText, { color: P.bg }]}>{mark}</Text>
              </View>
            )}
            <Text style={[styles.tiny, { color: P.sub }]} numberOfLines={1}>{item.providerName}</Text>
          </TouchableOpacity>
        );
      }}
    />
  );
}

function ProviderRow({ P, provider, on, onPress }: {
  P: Palette;
  provider: TheWeeklyProvider;
  on: boolean;
  onPress: (id: string) => void;
}) {
  const joined = provider.createdAt ? `Joined ${formatShortDate(provider.createdAt.slice(0, 10))}` : null;
  return (
    <TouchableOpacity
      onPress={() => onPress(provider.id)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.providerRow, { borderColor: on ? P.text : P.border, backgroundColor: P.card }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.body, { color: P.text, fontWeight: '700' }]} numberOfLines={1}>{provider.name}</Text>
        <Text style={[styles.small, { color: P.sub }]} numberOfLines={1}>
          {[`@${provider.slug}`, provider.area, joined].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Text style={[styles.link, { color: on ? P.text : P.sub }]}>{on ? 'PICKED' : 'PICK'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  backBtn: { width: 44, height: 44, justifyContent: 'center', marginLeft: -4 },
  backArrow: { fontSize: 24 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 28, letterSpacing: 1, marginTop: 4 },
  subtitle: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 18 },
  weekRow: { flexDirection: 'row', gap: 8, marginBottom: 22, flexWrap: 'wrap' },
  weekPill: { borderRadius: 999, borderWidth: 1, minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 4, marginBottom: 12 },
  name: { fontFamily: 'BakbakOne-Regular', fontSize: 14, letterSpacing: 1 },
  body: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, lineHeight: 20 },
  small: { fontFamily: 'Jura-VariableFont_wght', fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: 'Jura-VariableFont_wght', fontSize: 11, lineHeight: 15, marginTop: 4 },
  link: { fontFamily: 'BakbakOne-Regular', fontSize: 12, letterSpacing: 1.5 },
  thumb: { width: 96, height: 128, borderRadius: 10, borderWidth: 2 },
  badge: { position: 'absolute', top: 6, right: 6, minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { fontFamily: 'BakbakOne-Regular', fontSize: 11 },
  providerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8 },
  primaryBtn: { borderRadius: 100, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  actionBtn: { borderRadius: 100, borderWidth: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
});
