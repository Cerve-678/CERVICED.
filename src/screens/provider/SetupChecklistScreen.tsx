/**
 * Setup checklist — every row of the grouped setup checklist, opened from
 * My Profile's setup card. The card shows one line per group; this page shows
 * each row, what's missing in it, and opens the screen that fixes it.
 *
 * Spec: docs/superpowers/specs/2026-12-02-go-live-checklist-groups-design.md.
 * The rows, their done rules and the words come from
 * features/providers/setupChecklist.ts, shared with the card, so the two can
 * never disagree. This screen loads its own copy on focus, so a row fixed on
 * another screen is ticked when the provider comes back.
 *
 * Chrome follows BusinessDetailsScreen (same palette, header and close
 * button), since it's the same family of settings pages.
 */
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { SafeAreaView } from '../../components/SafeArea';
import { useTheme } from '../../contexts/ThemeContext';
import { useTranslation } from '../../i18n';
import { useBusinessPalette, type Palette } from '../../features/business-details/BusinessDetailsKit';
import {
  fetchSetupChecklist,
  SETUP_ROW_SCREENS,
  type SetupChecklist,
  type SetupGroup,
  type SetupRow,
  type SetupRowKey,
} from '../../features/providers/setupChecklist';
import { SetupProgressBar } from '../../features/providers/SetupProgressBar';
import type { ProviderServicesStackParamList } from '../../navigation/types';
import { logger } from '../../utils/logger';

type Props = NativeStackScreenProps<ProviderServicesStackParamList, 'SetupChecklist'>;

/** Amber reads as "outstanding" whatever the theme, same as My Profile's card. */
const AMBER = '#FF9500';

const RowItem = React.memo(({ row, onPress, C }: { row: SetupRow; onPress: (key: SetupRowKey) => void; C: Palette }) => {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      style={st.row}
      onPress={() => onPress(row.key)}
      disabled={row.done}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ disabled: row.done, checked: row.done }}
    >
      <Ionicons
        name={row.done ? 'checkmark-circle' : 'ellipse-outline'}
        size={20}
        color={row.done ? C.accent : C.sub}
        style={st.rowIcon}
      />
      <View style={{ flex: 1 }}>
        <Text
          style={[
            st.rowLabel,
            { color: row.done ? C.sub : C.text, textDecorationLine: row.done ? 'line-through' : 'none' },
          ]}
        >
          {row.label}
        </Text>
        {row.done ? null : <Text style={[st.rowHint, { color: C.sub }]}>{row.hint}</Text>}
      </View>
      {row.blocking && !row.done ? (
        <View style={[st.tag, { borderColor: AMBER + '73' }]}>
          <Text style={[st.tagText, { color: AMBER }]}>{t('providerProfile.myProfile.status.required')}</Text>
        </View>
      ) : null}
      {row.done ? null : <Ionicons name="chevron-forward" size={16} color={C.sub} style={st.rowIcon} />}
    </TouchableOpacity>
  );
});
RowItem.displayName = 'RowItem';

function GroupCard({ group, onPress, C }: { group: SetupGroup; onPress: (key: SetupRowKey) => void; C: Palette }) {
  const { t } = useTranslation();
  return (
    <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
      <View style={st.cardHead}>
        <Text style={[st.cardTitle, { color: C.text }]}>{group.name}</Text>
        {group.left > 0 ? (
          <Text style={[st.cardLeft, { color: C.sub }]}>{t('providerProfile.setup.left', { count: group.left })}</Text>
        ) : (
          <Ionicons name="checkmark-circle" size={20} color={C.accent} />
        )}
      </View>
      <Text style={[st.cardWhere, { color: C.sub }]}>{t('providerProfile.setup.in', { where: group.where })}</Text>
      {group.rows.map(row => (
        <RowItem key={row.key} row={row} onPress={onPress} C={C} />
      ))}
    </View>
  );
}

export default function SetupChecklistScreen({ navigation }: Props) {
  const { isDarkMode } = useTheme();
  const { t } = useTranslation();
  const C = useBusinessPalette();
  const [checklist, setChecklist] = useState<SetupChecklist | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchSetupChecklist()
        .then(result => {
          if (!active) return;
          setChecklist(result);
          setState('ready');
        })
        .catch(err => {
          logger.error('[SetupChecklist] load failed:', err);
          if (active) setState('error');
        });
      return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- attempt is the Try again trigger: bumping it re-runs this load
    }, [attempt]),
  );

  const handleRow = useCallback(
    (key: SetupRowKey) => {
      Haptics.selectionAsync().catch(() => {});
      if (key === 'ownerDetails') {
        navigation.navigate('AccountHolderDetails', { addDetailsForCurrentUser: true });
        return;
      }
      if (key === 'terms' || key === 'contact') {
        navigation.navigate('EditProfile', { setupTarget: key });
        return;
      }
      // Every SETUP_ROW_SCREENS target takes no params (SetupRoute), but
      // navigate's overloads can't take a union of route names, hence the cast.
      navigation.navigate(SETUP_ROW_SCREENS[key] as never);
    },
    [navigation],
  );

  return (
    <View style={[st.root, { backgroundColor: C.bg }]}>
      <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={[st.header, { borderBottomColor: C.border }]}>
          <Text style={[st.headerTitle, { color: C.text }]}>{t('providerProfile.setup.title')}</Text>
          <TouchableOpacity
            style={[st.closeBtn, { backgroundColor: C.surface }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }}
            activeOpacity={0.5}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          >
            <Ionicons name="close" size={22} color={C.sub} />
          </TouchableOpacity>
        </View>

        {state === 'loading' ? (
          <View style={st.center}><ActivityIndicator color={C.accent} /></View>
        ) : state === 'error' ? (
          <View style={st.center}>
            <Text style={[st.intro, { color: C.sub, textAlign: 'center' }]}>{t('providerProfile.setup.loadFailed')}</Text>
            <TouchableOpacity
              style={[st.retry, { backgroundColor: C.surface }]}
              onPress={() => { setState('loading'); setAttempt(n => n + 1); }}
              activeOpacity={0.7}
            >
              <Text style={[st.retryText, { color: C.text }]}>{t('providerProfile.setup.retry')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>
            <Text style={[st.intro, { color: C.sub }]}>{t('providerProfile.setup.intro')}</Text>
            {checklist ? (
              <>
                <SetupProgressBar
                  checklist={checklist}
                  tone={checklist.isLive ? C.accent : AMBER}
                  labelColor={C.sub}
                />
                <View style={{ height: 16 }} />
                {checklist.groups.map(group => (
                  <GroupCard key={group.key} group={group} onPress={handleRow} C={C} />
                ))}
              </>
            ) : null}
          </ScrollView>
        )}
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1 },
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  headerTitle: { flex: 1, fontFamily: 'BakbakOne-Regular', fontSize: 22, letterSpacing: 0.5 },
  closeBtn:    { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  retry: { marginTop: 4, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  retryText: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '800', fontSize: 13 },
  scroll: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 40 },
  intro:  { fontFamily: 'Jura-VariableFont_wght', fontWeight: '500', fontSize: 13, lineHeight: 19, marginBottom: 14, paddingHorizontal: 2 },
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 6, marginBottom: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { flex: 1, fontFamily: 'BakbakOne-Regular', fontSize: 16, letterSpacing: 0.3 },
  cardLeft: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '800', fontSize: 12 },
  cardWhere: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '500', fontSize: 12, marginTop: 2, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10 },
  rowIcon: { marginTop: 1 },
  rowLabel: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '800', fontSize: 14 },
  rowHint: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '500', fontSize: 12, lineHeight: 16, marginTop: 2 },
  tag: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, marginTop: 2 },
  tagText: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '800', fontSize: 9, letterSpacing: 0.8 },
});
