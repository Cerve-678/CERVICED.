/**
 * Edit one service — name, price, duration, latest start, description, and
 * whether clients can see it.
 *
 * Deliberately narrow. The fuller service editor in InfoRegScreen still owns
 * safety flags, tags, buffers, add-ons and photos; this is the set a provider
 * changes week to week, opened from the My Services manager without reposting
 * their whole catalogue.
 *
 * The one exception is findability. A service added here used to get no tags
 * at all, and client Search can only find what's written down, so a NEW
 * service — or one that still has no tags or no "who's it for" — gets tags
 * suggested from its name (suggestServiceDetails, pre-ticked), a who's-it-for
 * choice, and a description check. Once a service has tags, they're the full
 * editor's again and this sheet leaves them alone.
 *
 * Themed from the provider's own palette (passed in), like every other card on
 * that screen, rather than the app's light/dark tokens.
 */
import { useDescriptionTopics } from './useDescriptionTopics';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { accentOnSheet, withAlpha } from '../../constants/providerThemes';
import { onAccentInk, sheetInk } from './ProfilePageStyle';
import * as Haptics from 'expo-haptics';
import type { MyServiceDraft } from '../../services/databaseService';
import { useSystemBottomInset } from '../../utils/bottomSafeGap';
import {
  DESCRIPTION_PROBLEM_COPY,
  TAG_GROUP_KEYS,
  TECHNIQUE_TAGS_BY_CATEGORY,
  descriptionProblem,
  emptyTagGroups,
  hasNoTags,
  mergeTagGroups,
  normalizeAudiences,
  parseTypedTags,
  suggestServiceDetails,
  tagLabel,
  toggleAudience,
  type ServiceAudienceKey,
  type ServiceTagGroups,
  matchTypedTag,
  placeTypedTag,
} from './serviceTags';
import { formatLatestStart, latestStartToEditor } from '../../utils/latestStart';
import { PackFormHint, type PackFormKind } from '../info-packs/PackFormHint';
import { TOUR_KEYS } from '../../utils/coachMarkTours';
import { readableSheet } from '../../constants/readableWidth';
import { useTranslation, tr } from '../../i18n';

export interface ServiceEditorPalette {
  bg: string;
  card: string;
  text: string;
  sub: string;
  border: string;
  accent: string;
}

export interface ServiceEditorValue {
  name: string;
  price: string;
  /** Length as typed: whole hours plus leftover minutes ("1" + "30"), so a
   *  provider thinks in hours, the way services are priced and talked about. */
  hours: string;
  minutes: string;
  /** Latest start, 'HH:MM' UK time, or '' for any time in working hours. */
  latestStart: string;
  description: string;
  /** Only offered when editing. A new service always starts on the menu. */
  isActive: boolean;
  /** As stored. Only offered here while the service has none (see above). */
  tags: ServiceTagGroups;
  audiences: ServiceAudienceKey[];
}

/** What a service row looks like coming in. Strings, because that's what the
 *  inputs hold — the numeric parse happens once, on save. */
export function toEditorValue(service: {
  name: string;
  price: number;
  duration_minutes: number;
  latest_start_time?: string | null;
  description: string | null;
  is_active: boolean;
  tags?: string[] | null;
  technique_tags?: string[] | null;
  outcome_tags?: string[] | null;
  occasion_tags?: string[] | null;
  trend_names?: string[] | null;
  audiences?: readonly string[] | null;
}): ServiceEditorValue {
  return {
    name: service.name,
    price: String(service.price ?? ''),
    ...splitDuration(service.duration_minutes),
    latestStart: latestStartToEditor(service.latest_start_time),
    description: service.description ?? '',
    isActive: service.is_active,
    tags: {
      styleTags: service.tags ?? [],
      techniqueTags: service.technique_tags ?? [],
      outcomeTags: service.outcome_tags ?? [],
      occasionTags: service.occasion_tags ?? [],
      trendNames: service.trend_names ?? [],
    },
    audiences: normalizeAudiences(service.audiences),
  };
}

/** Stored minutes → the two boxes. A zero part is left blank rather than "0",
 *  so 45 min shows as just "45" in the minutes box. */
export function splitDuration(totalMinutes: number | null | undefined): Pick<ServiceEditorValue, 'hours' | 'minutes'> {
  if (!totalMinutes || totalMinutes <= 0) return { hours: '', minutes: '' };
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return { hours: h ? String(h) : '', minutes: m ? String(m) : '' };
}

/** The two boxes → minutes for the column, or null when either box holds
 *  something that isn't a whole number. A blank box counts as 0. */
export function editorDurationMinutes(value: Pick<ServiceEditorValue, 'hours' | 'minutes'>): number | null {
  const h = value.hours.trim() === '' ? 0 : Number(value.hours);
  const m = value.minutes.trim() === '' ? 0 : Number(value.minutes);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0) return null;
  return h * 60 + m;
}

export const EMPTY_SERVICE_VALUE: ServiceEditorValue = {
  name: '',
  price: '',
  hours: '',
  minutes: '',
  latestStart: '',
  description: '',
  isActive: true,
  tags: emptyTagGroups(),
  audiences: [],
};

/** Latest-start choices: on the hour, 9am to 8pm. A stored time off this grid
 *  (set some other way) still gets its own chip, so it's never hidden. */
const LATEST_START_HOURS = Array.from({ length: 12 }, (_, i) => `${String(9 + i).padStart(2, '0')}:00`);

function latestStartChoices(current: string): string[] {
  if (!current || LATEST_START_HOURS.includes(current)) return LATEST_START_HOURS;
  return [...LATEST_START_HOURS, current].sort();
}

const AUDIENCE_OPTIONS: { value: ServiceAudienceKey; label: string }[] = [
  { value: 'women', get label() { return tr('providerProfile.opt.women'); } },
  { value: 'men', get label() { return tr('providerProfile.opt.men'); } },
  { value: 'they_them', get label() { return tr('providerProfile.ui.theyThem'); } },
  { value: 'kids', get label() { return tr('providerProfile.ui.kids'); } },
];

/** How many unticked starter chips to offer when nothing can be suggested. */
const STARTER_CHIP_COUNT = 10;

type TagChip = { group: keyof ServiceTagGroups; tag: string };

/** Null when the value is usable; otherwise the reason, phrased for the
 *  provider rather than for the column that would reject it. */
function validateServiceValue(value: ServiceEditorValue): string | null {
  if (!value.name.trim()) return tr('providerProfile.serviceEditor.nameRequired');
  const price = Number(value.price);
  // Left blank it would read as 0 and save as free.
  if (!value.price.trim() || !Number.isFinite(price) || price < 0) return 'Enter a price, or 0 if it varies.';
  const duration = editorDurationMinutes(value);
  // A zero-length service is what made bookings look like they occupied no
  // time at all and never clash with anything — see the schedule-issues work.
  if (duration === null || duration <= 0) {
    return 'Enter how long it takes, in hours and minutes.';
  }
  return null;
}

/** What a NEW service also needs before it's saved: enough for a client to
 *  know what it is and for Search to find it. Existing services are never
 *  blocked on these, so a price change can't be held up by an old service's
 *  missing tags; the My Services review card asks for those instead. */
function findabilityProblem(value: ServiceEditorValue, tags: ServiceTagGroups, audiences: readonly ServiceAudienceKey[]): string | null {
  const problem = descriptionProblem(value.description, value.name);
  if (problem) return DESCRIPTION_PROBLEM_COPY[problem];
  if (hasNoTags(tags)) return 'Tick at least one tag, so clients searching for it can find this service.';
  if (audiences.length === 0) return 'Choose who this service is for.';
  return null;
}

function toDraft(
  value: ServiceEditorValue,
  isNew: boolean,
  findability: { tags: ServiceTagGroups | null; audiences: ServiceAudienceKey[] },
): MyServiceDraft {
  return {
    name: value.name.trim(),
    price: Number(value.price),
    // validateServiceValue has already rejected a null here.
    durationMinutes: editorDurationMinutes(value) ?? 0,
    latestStartTime: value.latestStart || null,
    description: value.description.trim() || null,
    ...(isNew ? {} : { isActive: value.isActive }),
    ...(findability.tags ? { tags: findability.tags } : {}),
    ...(findability.audiences.length ? { audiences: findability.audiences } : {}),
  };
}

export default function ServiceEditorSheet({
  visible,
  initial,
  categoryName,
  fallbackKind,
  isNew,
  saving,
  palette,
  onSave,
  onSaveAndOpen,
  onClose,
}: {
  visible: boolean;
  initial: ServiceEditorValue;
  categoryName: string;
  /** The business's own category (providers.service_category), for headings
   *  whose name doesn't say ("French tips"). */
  fallbackKind?: string | null;
  isNew: boolean;
  saving: boolean;
  palette: ServiceEditorPalette;
  onSave: (draft: MyServiceDraft) => void;
  /** Saves like onSave, then opens Info Packs or Forms. When given, the
   *  sheet shows the Info Pack / Form tip under the description. */
  onSaveAndOpen?: (draft: MyServiceDraft, kind: PackFormKind) => void;
  onClose: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const bottomInset = useSystemBottomInset();
  const { t } = useTranslation();
  const [value, setValue] = useState<ServiceEditorValue>(initial);
  const pageInk = sheetInk(palette.bg);
  const pageAccent = accentOnSheet(palette.accent, palette.bg);
  const accentInk = onAccentInk(palette.accent).text;
  const [error, setError] = useState<string | null>(null);
  // Until the provider taps a chip, the ticked tags follow the name as it's
  // typed. After that they're the provider's, and typing changes nothing.
  const [tagsTouched, setTagsTouched] = useState(false);
  const [audienceTouched, setAudienceTouched] = useState(false);
  const [ownTag, setOwnTag] = useState('');

  // Reseed every time the sheet opens. Without this the second service you
  // tapped would open showing the first one's values.
  useEffect(() => {
    if (visible) {
      setValue(initial);
      setError(null);
      setTagsTouched(false);
      setAudienceTouched(false);
      setOwnTag('');
    }
  }, [visible, initial]);

  const offerTags = isNew || hasNoTags(initial.tags);
  const offerAudience = isNew || initial.audiences.length === 0;

  const suggestion = useMemo(
    () => suggestServiceDetails({ name: value.name, categoryName, fallbackKind }),
    [value.name, categoryName, fallbackKind],
  );
  const tags = useMemo(
    () => (tagsTouched ? value.tags : mergeTagGroups(initial.tags, suggestion)),
    [tagsTouched, value.tags, initial.tags, suggestion],
  );
  const audiences = useMemo<ServiceAudienceKey[]>(() => {
    if (audienceTouched) return value.audiences;
    return initial.audiences.length > 0 ? initial.audiences : suggestion.audiences;
  }, [audienceTouched, value.audiences, initial.audiences, suggestion.audiences]);

  // Ticked first, then what's worth a tap, then (only when nothing could be
  // read from the name) the category's first few technique tags to start
  // from. Keyed by group+tag, since one word can be two groups' option.
  const chips = useMemo<TagChip[]>(() => {
    const seen = new Set<string>();
    const out: TagChip[] = [];
    const push = (group: keyof ServiceTagGroups, tag: string) => {
      if (seen.has(tag)) return;
      seen.add(tag);
      out.push({ group, tag });
    };
    for (const group of TAG_GROUP_KEYS) for (const tag of tags[group]) push(group, tag);
    // A suggestion the provider unticked keeps its chip, so they can change
    // their mind; dropping it made an untick impossible to undo.
    for (const group of TAG_GROUP_KEYS) for (const tag of suggestion[group]) push(group, tag);
    for (const group of TAG_GROUP_KEYS) for (const tag of suggestion.alsoConsider[group]) push(group, tag);
    if (out.length === 0) {
      for (const tag of (TECHNIQUE_TAGS_BY_CATEGORY[suggestion.kind] ?? []).slice(0, STARTER_CHIP_COUNT)) {
        push('techniqueTags', tag);
      }
    }
    return out;
  }, [tags, suggestion]);

  const toggleChip = useCallback((chip: TagChip) => {
    Haptics.selectionAsync().catch(() => {});
    setTagsTouched(true);
    setValue(v => {
      const current = tags[chip.group];
      const next = current.includes(chip.tag) ? current.filter(t => t !== chip.tag) : [...current, chip.tag];
      return { ...v, tags: { ...tags, [chip.group]: next } };
    });
  }, [tags]);

  // A word the chips don't have. Typed text that IS a chip ticks that chip;
  // anything new goes in the style tags — the one group the full editor
  // always shows, so it can be seen and unticked there too.
  const addOwnTags = useCallback(() => {
    const typed = parseTypedTags(ownTag);
    setOwnTag('');
    if (!typed.length) return;
    Haptics.selectionAsync().catch(() => {});
    setTagsTouched(true);
    setValue(v => {
      const next: ServiceTagGroups = { ...tags };
      for (const raw of typed) {
        // A chip already showing keeps its section; otherwise the section
        // whose chips hold it, spelt the way the chip is ("box braid").
        const showing = chips.find(c => c.tag === matchTypedTag(raw, [c.tag]));
        const { group, tag } = showing ?? placeTypedTag(raw, suggestion.kind);
        if (!next[group].includes(tag)) next[group] = [...next[group], tag];
      }
      return { ...v, tags: next };
    });
  }, [ownTag, tags, chips, suggestion.kind]);

  const descriptionTopics = useDescriptionTopics(value.name, value.description);

  const descriptionHint = useMemo(() => {
    if (!value.description.trim()) return null;
    const problem = descriptionProblem(value.description, value.name);
    return problem ? DESCRIPTION_PROBLEM_COPY[problem] : null;
  }, [value.description, value.name]);

  /** The draft to save, or null (with the reason shown) when it can't be. */
  const readyDraft = useCallback((): MyServiceDraft | null => {
    const problem =
      validateServiceValue(value) ??
      (isNew ? findabilityProblem(value, tags, audiences) : null);
    if (problem) {
      setError(problem);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return null;
    }
    setError(null);
    return toDraft(value, isNew, {
      tags: offerTags && !hasNoTags(tags) ? tags : null,
      audiences: offerAudience ? audiences : [],
    });
  }, [value, isNew, tags, audiences, offerTags, offerAudience]);

  const handleSave = useCallback(() => {
    const draft = readyDraft();
    if (draft) onSave(draft);
  }, [readyDraft, onSave]);

  // Opening Info Packs or Forms closes this sheet, so it saves first rather
  // than throw away what's been typed.
  const saveAndOpen = useCallback((kind: PackFormKind): boolean => {
    if (saving || !onSaveAndOpen) return false;
    const draft = readyDraft();
    if (!draft) return false;
    onSaveAndOpen(draft, kind);
    return true;
  }, [saving, onSaveAndOpen, readyDraft]);

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.sheet, { backgroundColor: palette.bg }]}
        >
          <View style={styles.grabber} />

          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: pageInk.sub }]}>
                {categoryName.toUpperCase()}
              </Text>
              <Text style={[styles.title, { color: pageInk.text }]}>
                {isNew ? t('providerProfile.serviceEditor.newTitle') : t('providerProfile.serviceEditor.editTitle')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={22} color={pageInk.sub} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={styles.body}>
            {/* The price list hides a service with a swipe. This switch is the
                same action for anyone who never finds the swipe. */}
            {isNew ? null : (
              <View
                style={[styles.visibilityRow, { backgroundColor: palette.card, borderColor: palette.border }]}
              >
                <View style={styles.visibilityText}>
                  <Text style={[styles.visibilityTitle, { color: palette.text }]}>
                    {value.isActive ? t('providerProfile.serviceEditor.onMenu') : t('providerProfile.serviceEditor.hidden')}
                  </Text>
                  <Text style={[styles.visibilityHint, { color: palette.sub }]}>
                    {/* Only what hiding actually does. Whether a shown service
                        can be BOOKED also depends on going live and on
                        availability, so this doesn't promise that. */}
                    {value.isActive
                      ? t('providerProfile.serviceEditor.shownHint')
                      : t('providerProfile.serviceEditor.hiddenHint')}
                  </Text>
                </View>
                <Switch
                  value={value.isActive}
                  onValueChange={isActive => {
                    Haptics.selectionAsync().catch(() => {});
                    setValue(v => ({ ...v, isActive }));
                  }}
                  trackColor={{ false: withAlpha(palette.text, 0.18), true: palette.accent }}
                  ios_backgroundColor={withAlpha(palette.text, 0.18)}
                  thumbColor={value.isActive ? '#fff' : '#E5E5EA'}
                  accessibilityLabel={t('providerProfile.serviceEditor.visibleA11y')}
                />
              </View>
            )}

            <Text style={[styles.label, { color: pageInk.sub }]}>{t('providerProfile.serviceEditor.name')}</Text>
            <TextInput
              value={value.name}
              onChangeText={name => setValue(v => ({ ...v, name }))}
              placeholder={t('providerProfile.serviceEditor.namePlaceholder')}
              placeholderTextColor={palette.sub}
              style={[styles.input, { color: palette.text, backgroundColor: palette.card, borderColor: palette.border }]}
            />

            <View style={styles.pairRow}>
              <View style={styles.pairItem}>
                <Text style={[styles.label, { color: pageInk.sub }]}>{t('providerProfile.serviceEditor.price')}</Text>
                <TextInput
                  value={value.price}
                  onChangeText={price => setValue(v => ({ ...v, price }))}
                  keyboardType="decimal-pad"
                  placeholder="35"
                  placeholderTextColor={palette.sub}
                  style={[styles.input, { color: palette.text, backgroundColor: palette.card, borderColor: palette.border }]}
                />
              </View>
              <View style={styles.pairItem}>
                <Text style={[styles.label, { color: pageInk.sub }]}>HOW LONG</Text>
                <View style={styles.durationRow}>
                  <TextInput
                    value={value.hours}
                    onChangeText={hours => setValue(v => ({ ...v, hours }))}
                    keyboardType="number-pad"
                    placeholder="1"
                    placeholderTextColor={palette.sub}
                    accessibilityLabel={t('providerProfile.home.hours')}
                    style={[styles.input, styles.durationInput, { color: palette.text, backgroundColor: palette.card, borderColor: palette.border }]}
                  />
                  <Text style={[styles.durationUnit, { color: pageInk.sub }]}>hr</Text>
                  <TextInput
                    value={value.minutes}
                    onChangeText={minutes => setValue(v => ({ ...v, minutes }))}
                    keyboardType="number-pad"
                    placeholder="30"
                    placeholderTextColor={palette.sub}
                    accessibilityLabel={t('providerProfile.ui.minutes')}
                    style={[styles.input, styles.durationInput, { color: palette.text, backgroundColor: palette.card, borderColor: palette.border }]}
                  />
                  <Text style={[styles.durationUnit, { color: pageInk.sub }]}>min</Text>
                </View>
              </View>
            </View>

            <Text style={[styles.label, { color: pageInk.sub }]}>LATEST START</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.timeChipRow}
            >
              {['', ...latestStartChoices(value.latestStart)].map(time => {
                const on = value.latestStart === time;
                return (
                  <TouchableOpacity
                    key={time || 'any'}
                    style={[
                      styles.chip,
                      { borderColor: on ? palette.accent : palette.border, backgroundColor: on ? palette.accent : palette.card },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setValue(v => ({ ...v, latestStart: time }));
                    }}
                    activeOpacity={0.75}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, { color: on ? accentInk : palette.text }]}>
                      {time ? formatLatestStart(time) : t('providerProfile.opt.anyTime')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <Text style={[styles.hint, { color: pageInk.sub }]}>
              {value.latestStart
                ? tr('providerProfile.ui.latestStart', { time: formatLatestStart(value.latestStart) })
                : t('providerProfile.ui.clientsCanBookItToStart')}
            </Text>

            <Text style={[styles.label, { color: pageInk.sub }]}>{t('providerProfile.serviceEditor.description')}</Text>
            <TextInput
              value={value.description}
              onChangeText={description => setValue(v => ({ ...v, description }))}
              placeholder={t('providerProfile.serviceEditor.descriptionPlaceholder')}
              placeholderTextColor={palette.sub}
              multiline
              style={[
                styles.input,
                styles.inputMultiline,
                { color: palette.text, backgroundColor: palette.card, borderColor: palette.border },
              ]}
            />
            {/* Wording offered, never written in for them. */}
            {!value.description.trim() && suggestion.descriptionIdeas.map(idea => (
              <TouchableOpacity
                key={idea}
                style={[styles.suggestRow, { borderColor: pageInk.border }]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setValue(v => ({ ...v, description: idea }));
                }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={tr('providerProfile.ui.useSuggestionA11y', { idea })}
              >
                <Ionicons name="sparkles-outline" size={14} color={pageAccent} />
                <Text style={[styles.suggestText, { color: pageInk.text }]} numberOfLines={4}>
                  {tr('providerProfile.ui.useSuggestion', { idea })}
                </Text>
              </TouchableOpacity>
            ))}
            {descriptionTopics.length > 0 ? (
              <Text style={[styles.hint, { color: pageInk.sub }]}>
                {t('providerProfile.ui.othersOfferingThisOftenMention')} {descriptionTopics.join(', ')}.
              </Text>
            ) : null}
            {descriptionHint ? (
              <Text style={[styles.hint, { color: pageInk.sub }]}>{descriptionHint}</Text>
            ) : null}
            {onSaveAndOpen ? (
              <PackFormHint
                tour={TOUR_KEYS.PROVIDER_SERVICE_PACK_TIP}
                title={t('providerProfile.ui.aftercareOrQuestionsBeforeTheyCome')}
                body={t('providerProfile.ui.putThemInAnInfoPack')}
                note="Saves this service first."
                palette={{ ...palette, pageSub: pageInk.sub, pageAccent }}
                onOpen={saveAndOpen}
              />
            ) : null}

            {offerTags ? (
              <>
                <Text style={[styles.label, { color: pageInk.sub }]}>HELP CLIENTS FIND IT</Text>
                <Text style={[styles.hint, styles.hintTight, { color: pageInk.sub }]}>
                  {hasNoTags(tags)
                    ? t('providerProfile.ui.tickTheWordsClientsWouldSearch')
                    : t('providerProfile.ui.tickedFromTheNameUntickAnything')}
                </Text>
                <View style={styles.chipGrid}>
                  {chips.map(chip => {
                    const on = tags[chip.group].includes(chip.tag);
                    return (
                      <TouchableOpacity
                        key={`${chip.group}:${chip.tag}`}
                        style={[
                          styles.chip,
                          { borderColor: on ? palette.accent : palette.border, backgroundColor: on ? withAlpha(palette.accent, 0.16) : palette.card },
                        ]}
                        onPress={() => toggleChip(chip)}
                        activeOpacity={0.75}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                      >
                        <Text style={[styles.chipText, { color: on ? palette.accent : palette.text }]}>{tagLabel(chip.tag)}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={styles.ownTagRow}>
                  <TextInput
                    value={ownTag}
                    onChangeText={setOwnTag}
                    onSubmitEditing={addOwnTags}
                    placeholder={t('providerProfile.ui.addYourOwnCommasForMore')}
                    placeholderTextColor={palette.sub}
                    returnKeyType="done"
                    autoCapitalize="none"
                    accessibilityLabel={t('providerProfile.ui.addYourOwnTag')}
                    style={[styles.input, styles.ownTagInput, { color: palette.text, backgroundColor: palette.card, borderColor: palette.border }]}
                  />
                  <TouchableOpacity
                    style={[styles.ownTagButton, { backgroundColor: ownTag.trim() ? palette.accent : withAlpha(palette.text, 0.12) }]}
                    onPress={addOwnTags}
                    disabled={!ownTag.trim()}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={t('providerProfile.ui.addTag')}
                  >
                    <Ionicons name="add" size={20} color={ownTag.trim() ? accentInk : palette.sub} />
                  </TouchableOpacity>
                </View>
              </>
            ) : null}

            {offerAudience ? (
              <>
                <Text style={[styles.label, { color: pageInk.sub }]}>WHO’S IT FOR?</Text>
                <View style={styles.chipGrid}>
                  {AUDIENCE_OPTIONS.map(option => {
                    const on = audiences.includes(option.value);
                    return (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.chip,
                          { borderColor: on ? palette.accent : palette.border, backgroundColor: on ? palette.accent : palette.card },
                        ]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setAudienceTouched(true);
                          const next = toggleAudience(audiences, option.value);
                          setValue(v => ({ ...v, audiences: next }));
                        }}
                        activeOpacity={0.75}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                      >
                        <Text style={[styles.chipText, { color: on ? accentInk : palette.text }]}>{option.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Text style={[styles.footnote, { color: pageInk.sub }]}>
              {t('providerProfile.ui.photosAddOnsSafetyDetailsAnd')}
            </Text>
          </ScrollView>

          <TouchableOpacity
            style={[styles.saveButton, { backgroundColor: palette.accent, opacity: saving ? 0.6 : 1, marginBottom: Math.max(28, bottomInset + 16) }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={[styles.saveButtonText, { color: accentInk }]}>
              {saving ? t('common.saving') : isNew ? 'Add service' : 'Save changes'}
            </Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: { ...readableSheet,
    maxHeight: '86%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
  },
  grabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(126,102,103,0.35)',
    marginTop: 10,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  eyebrow: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 3,
  },
  title: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 21,
  },
  body: {
    flexGrow: 0,
  },
  label: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  inputMultiline: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  pairRow: {
    flexDirection: 'row',
    gap: 12,
  },
  pairItem: {
    flex: 1,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durationInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  durationUnit: {
    fontSize: 13,
  },
  visibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 4,
  },
  visibilityText: {
    flex: 1,
  },
  visibilityTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
  },
  visibilityHint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  error: {
    color: '#FF453A',
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    marginTop: 12,
  },
  hint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 6,
  },
  hintTight: {
    marginTop: 0,
    marginBottom: 8,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 8,
  },
  suggestText: {
    flex: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 12,
    lineHeight: 16,
  },
  timeChipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 4,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
  },
  ownTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  ownTagInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
  },
  ownTagButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footnote: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 16,
  },
  saveButton: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  saveButtonText: {
    fontFamily: 'BakbakOne-Regular',
    color: '#FFFFFF',
    fontSize: 15,
  },
});
