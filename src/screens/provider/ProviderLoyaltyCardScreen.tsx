// Promotions → Loyalty card. The artist sets up her own stamp card: which of
// two looks, how many visits fill it, the reward, which services count, and
// whether stamps go on by themselves or only when she adds them.
// The card at the top is the one her clients will see, in her own colours.
import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemedBackground } from '../../components/ThemedBackground';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { useAppDialog } from '../../components/AppDialog';
import {
  getMyLoyaltyCard,
  getMyProviderProfile,
  getMyProviderServices,
  saveMyLoyaltyCard,
} from '../../services/databaseService';
import type { DbProvider, DbService } from '../../types/database';
import type { LoyaltyCardLook, LoyaltyCardSettings, LoyaltyRewardType, LoyaltyStamping } from '../../types/loyalty';
import { LoyaltyCardView } from '../../features/loyalty/LoyaltyCardView';
import { LoyaltyCardHowItWorks } from '../../features/loyalty/LoyaltyCardHowItWorks';
import { useHowItWorks } from '../../components/HowItWorksSheet';
import { validateLoyaltyCardForm, type LoyaltyCardForm } from '../../features/loyalty/loyaltyCardForm';
import { rewardLimitHint } from '../../features/loyalty/rewardLimitHint';
import { toUserMessage, toUserMessageAllowingDbGuard } from '../../utils/userFacingError';

const VISIT_CHOICES = [4, 5, 6, 8, 10];

const EMPTY_FORM: LoyaltyCardForm = {
  look: 'stamps',
  visitsRequired: 6,
  rewardType: 'percent',
  // Starts empty with a grey "10" as the example (owner, 2026-12-24), so
  // nobody saves a 50% card by not touching the box.
  rewardValue: '',
  rewardCap: '',
  serviceIds: [],
  // A new card starts on "By you" (owner, 2026-12-16). Cards saved before
  // the choice existed stay on 'auto', the database default, which older
  // builds without the choice also get.
  stamping: 'manual',
  isActive: true,
};

function formFrom(card: LoyaltyCardSettings): LoyaltyCardForm {
  return {
    look: card.look,
    visitsRequired: card.visitsRequired,
    rewardType: card.rewardType,
    rewardValue: String(card.rewardValue),
    rewardCap: card.rewardCap === null ? '' : String(card.rewardCap),
    serviceIds: card.serviceIds,
    stamping: card.stamping,
    isActive: card.isActive,
  };
}

export default function ProviderLoyaltyCardScreen() {
  const { palette: P, theme } = useTheme();
  const { showToast, DialogHost } = useAppDialog();
  const navigation = useNavigation();
  const howItWorks = useHowItWorks();
  const showHowItWorks = howItWorks.show;
  // Native header (back chevron + swipe): its title and chevron in this hat's
  // ink, and the ⓘ at the top right that explains how the card works.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTintColor: P.text,
      headerTitleStyle: { color: P.text },
      headerRight: () => (
        <TouchableOpacity
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); showHowItWorks(); }}
          hitSlop={10}
          activeOpacity={0.7}
          style={[st.infoBtn, { backgroundColor: P.iconBg }]}
          accessibilityRole="button"
          accessibilityLabel="How your loyalty card works"
        >
          <Ionicons name="information" size={15} color={P.text} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, P.text, P.iconBg, showHowItWorks]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState<LoyaltyCardSettings | null>(null);
  const [profile, setProfile] = useState<DbProvider | null>(null);
  const [services, setServices] = useState<DbService[]>([]);
  const [form, setForm] = useState<LoyaltyCardForm>(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [card, me, svc] = await Promise.all([
        getMyLoyaltyCard(),
        getMyProviderProfile(),
        getMyProviderServices(),
      ]);
      setExisting(card);
      setForm(card ? formFrom(card) : EMPTY_FORM);
      setProfile(me);
      setServices(svc);
      setLoadError(false);
    } catch (e) {
      setLoadError(true);
      showToast(toUserMessage(e, 'Your loyalty card couldn’t load.', 'ProviderLoyaltyCardScreen.load'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const set = <K extends keyof LoyaltyCardForm>(key: K, value: LoyaltyCardForm[K]) => {
    Haptics.selectionAsync().catch(() => {});
    setForm(f => ({ ...f, [key]: value }));
  };

  const checked = useMemo(() => validateLoyaltyCardForm(form), [form]);
  const previewValue = checked.ok ? checked.value.rewardValue : 10;
  const previewCap = checked.ok ? checked.value.rewardCap : null;

  const toggleService = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setForm(f => {
      // Empty means every service. Unticking one from "all" leaves the rest.
      const current = f.serviceIds.length === 0 ? services.map(s => s.id) : f.serviceIds;
      const next = current.includes(id) ? current.filter(x => x !== id) : [...current, id];
      return { ...f, serviceIds: next.length === services.length ? [] : next };
    });
  };

  const save = async () => {
    if (!checked.ok) { showToast(checked.error, 'error'); return; }
    setSaving(true);
    try {
      const saved = await saveMyLoyaltyCard(checked.value);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setExisting(saved);
      setForm(formFrom(saved));
      showToast(existing
        ? 'Saved. Clients part-way through a card keep the deal they started on.'
        : 'Your loyalty card is out. Clients collect a stamp each visit.', 'success');
    } catch (e) {
      showToast(toUserMessageAllowingDbGuard(e, 'Your loyalty card didn’t save. Try again.', 'ProviderLoyaltyCardScreen.save'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const chip = (label: string, on: boolean, onPress: () => void, key?: string) => (
    <TouchableOpacity
      key={key ?? label}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[st.chip, { backgroundColor: on ? P.accent : P.surface }]}
    >
      <Text style={[st.chipText, { color: on ? P.onAccent : P.text }]}>{label}</Text>
    </TouchableOpacity>
  );

  const tile = (on: boolean, onPress: () => void, label: string, hint: string) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[st.lookTile, { borderColor: on ? P.accent : P.border, backgroundColor: P.card }]}
    >
      <Text style={[st.lookName, { color: P.text }]}>{label}</Text>
      <Text style={[st.hint, { color: P.sub }]}>{hint}</Text>
    </TouchableOpacity>
  );
  const lookTile = (look: LoyaltyCardLook, label: string, hint: string) =>
    tile(form.look === look, () => set('look', look), label, hint);
  const stampingTile = (stamping: LoyaltyStamping, label: string, hint: string) =>
    tile(form.stamping === stamping, () => set('stamping', stamping), label, hint);

  const allServices = form.serviceIds.length === 0;

  return (
    <ThemedBackground style={{ flex: 1 }}>
      <FocusAwareStatusBar barStyle={theme.statusBar} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={st.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ActivityIndicator color={P.accent} style={{ marginTop: 40 }} />
        ) : loadError ? (
          <TouchableOpacity onPress={() => void load()} activeOpacity={0.7} style={{ marginTop: 40 }}>
            <Text style={[st.hint, { color: P.sub, textAlign: 'center' }]}>Your loyalty card couldn’t load. Tap to try again.</Text>
          </TouchableOpacity>
        ) : (
          <>
            <Text style={[st.intro, { color: P.sub }]}>
              Your own card, in your colours. Clients keep it in Rewards and collect a stamp every visit.
            </Text>

            <LoyaltyCardView
              look={form.look}
              providerName={profile?.display_name ?? 'Your name'}
              providerLogoUrl={profile?.logo_url ?? null}
              profileTheme={profile?.profile_theme ?? null}
              accentColor={profile?.accent_color ?? null}
              visitsRequired={form.visitsRequired}
              stamps={Math.max(1, form.visitsRequired - 2)}
              rewardType={form.rewardType}
              rewardValue={previewValue}
              rewardCap={previewCap}
            />

            <Text style={[st.label, { color: P.sub }]}>LOOK</Text>
            <View style={st.looks}>
              {lookTile('stamps', 'Stamps', 'Numbered circles, ticked off')}
              {lookTile('mark', 'Your mark', profile?.logo_url ? 'Your logo, pressed in like ink' : 'Your initial, pressed in like ink')}
            </View>

            <Text style={[st.label, { color: P.sub }]}>REWARD AFTER</Text>
            <View style={st.chips}>
              {VISIT_CHOICES.map(n => chip(`${n} visits`, form.visitsRequired === n, () => set('visitsRequired', n), String(n)))}
            </View>

            <Text style={[st.label, { color: P.sub }]}>THEY GET</Text>
            <View style={st.chips}>
              {chip('% off', form.rewardType === 'percent', () => set('rewardType', 'percent' as LoyaltyRewardType))}
              {chip('£ off', form.rewardType === 'amount', () => set('rewardType', 'amount' as LoyaltyRewardType))}
            </View>
            <View style={[st.inputRow, { backgroundColor: P.card }]}>
              {form.rewardType === 'amount' && <Text style={[st.inputAffix, { color: P.text }]}>£</Text>}
              <TextInput
                value={form.rewardValue}
                onChangeText={v => setForm(f => ({ ...f, rewardValue: v }))}
                keyboardType="decimal-pad"
                placeholder="10"
                placeholderTextColor={P.sub}
                style={[st.input, { color: P.text }]}
                accessibilityLabel={form.rewardType === 'percent' ? 'Percentage off' : 'Pounds off'}
                maxLength={6}
              />
              {form.rewardType === 'percent' && <Text style={[st.inputAffix, { color: P.text }]}>% off their next visit</Text>}
              {form.rewardType === 'amount' && <Text style={[st.inputAffix, { color: P.text }]}>off their next visit</Text>}
            </View>
            {form.rewardType === 'percent' && (
              <View style={[st.inputRow, { backgroundColor: P.card }]}>
                <Text style={[st.inputAffix, { color: P.text }]}>Most it takes off £</Text>
                <TextInput
                  value={form.rewardCap}
                  onChangeText={v => setForm(f => ({ ...f, rewardCap: v }))}
                  keyboardType="decimal-pad"
                  placeholder="no limit"
                  placeholderTextColor={P.sub}
                  style={[st.input, { color: P.text }]}
                  accessibilityLabel="Most it can take off, in pounds"
                  maxLength={7}
                />
              </View>
            )}
            {form.rewardType === 'percent' && (
              <Text style={[st.hint, { color: P.sub, marginTop: 6 }]}>{rewardLimitHint(form.rewardValue)}</Text>
            )}
            <Text style={[st.hint, { color: P.sub, marginTop: 6 }]}>
              It comes off their next booking with you in the app, and you pay for it.
            </Text>

            <Text style={[st.label, { color: P.sub }]}>VISITS THAT COUNT</Text>
            <View style={[st.block, { backgroundColor: P.card }]}>
              {services.length === 0 ? (
                <Text style={[st.hint, { color: P.sub, paddingVertical: 12 }]}>Add a service and every visit will count.</Text>
              ) : services.map(s => {
                const on = allServices || form.serviceIds.includes(s.id);
                return (
                  <View key={s.id} style={[st.serviceRow, { borderBottomColor: P.sep }]}>
                    <Text style={[st.serviceName, { color: P.text }]} numberOfLines={1}>{s.name}</Text>
                    <Switch
                      value={on}
                      onValueChange={() => toggleService(s.id)}
                      trackColor={{ true: P.accent, false: P.surface }}
                      accessibilityLabel={`${s.name} counts`}
                    />
                  </View>
                );
              })}
            </View>

            <Text style={[st.label, { color: P.sub }]}>HOW STAMPS GO ON</Text>
            <View style={st.looks}>
              {stampingTile('manual', 'By you', 'Nothing stamps itself. Add each one from their booking or from Clientele.')}
              {stampingTile('auto', 'By themselves', 'A visit they book and pay for in the app stamps itself once the appointment’s done.')}
            </View>

            {existing && (
              <View style={[st.block, st.activeRow, { backgroundColor: P.card }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[st.serviceName, { color: P.text }]}>Card is active</Text>
                  {/* The card left the artist page on 2026-12-09 (#1139), so
                      off no longer hides anything there (owner, 2026-12-23).
                      Off still lets clients finish a card they started
                      (owner, 2026-12-24). */}
                  <Text style={[st.hint, { color: P.sub }]}>Off means no new cards. Clients who’ve already started can still finish theirs.</Text>
                </View>
                <Switch
                  value={form.isActive}
                  onValueChange={v => set('isActive', v)}
                  trackColor={{ true: P.accent, false: P.surface }}
                  accessibilityLabel="Card is active"
                />
              </View>
            )}

            <TouchableOpacity
              onPress={() => void save()}
              disabled={saving}
              activeOpacity={0.7}
              accessibilityRole="button"
              style={[st.saveBtn, { backgroundColor: P.accent, opacity: saving ? 0.6 : 1 }]}
            >
              {saving
                ? <ActivityIndicator color={P.onAccent} />
                : <Text style={[st.saveText, { color: P.onAccent }]}>{existing ? 'Save' : 'Give out my card'}</Text>}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
      <LoyaltyCardHowItWorks
        visible={howItWorks.open}
        P={P}
        card={{
          look: form.look,
          providerName: profile?.display_name ?? 'Your name',
          providerLogoUrl: profile?.logo_url ?? null,
          profileTheme: profile?.profile_theme ?? null,
          accentColor: profile?.accent_color ?? null,
          visitsRequired: form.visitsRequired,
          rewardType: form.rewardType,
          rewardValue: previewValue,
          rewardCap: previewCap,
          stamping: form.stamping,
        }}
        onClose={howItWorks.hide}
      />
      <DialogHost />
    </ThemedBackground>
  );
}

const st = StyleSheet.create({
  infoBtn: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 48, paddingTop: 8 },
  intro: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 24, marginBottom: 10 },
  looks: { flexDirection: 'row', gap: 10 },
  lookTile: { flex: 1, borderWidth: 2, borderRadius: 14, padding: 12, gap: 4 },
  lookName: { fontSize: 15, fontWeight: '700' },
  hint: { fontSize: 12, lineHeight: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 14, marginTop: 10, gap: 4 },
  input: { fontSize: 16, fontWeight: '600', paddingVertical: 12, minWidth: 48 },
  inputAffix: { fontSize: 14 },
  block: { borderRadius: 14, paddingHorizontal: 14 },
  serviceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  serviceName: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, marginTop: 24 },
  saveBtn: { marginTop: 28, borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  saveText: { fontSize: 15, fontWeight: '700' },
});
