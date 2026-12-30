// src/utils/maintenanceSuggestions.ts
//
// The rules engine behind "Your suggestions" in Maintenance setup. Pure: same
// inputs, same output, no I/O, no clock (today is passed in).
//
// What it may and may not do (legal-flagger mitigations, 2026-10-10):
//  - Beauty Profile answers only choose WHICH service types are offered.
//    Every suggested interval comes from MAINTENANCE_SERVICE_TYPES' single
//    neutral default — no answer makes an interval longer or shorter. (A
//    booking-made item can later learn from the client's own booking history;
//    that's server-side and never reads the profile.)
//  - Skin tone is never read. Skin CONCERNS and SENSITIVE AREAS are never
//    read either: several concerns are medical conditions (eczema, psoriasis,
//    rosacea), sensitive areas describe skin sensitivity, and offering a
//    treatment because of either is advice, not a reminder.
//  - Every suggestion carries the answer it came from, shown to the client as
//    "from your answer: …".
//  - Bookable services only. Patch tests are not suggested: the app has no
//    basis to say when one is due (see MaintenanceScreen's patch-test card).

import {
  getMaintenanceServiceType,
  maintenanceTypeLabel,
  type MaintenanceTypeKey,
} from '../constants/maintenanceServiceTypes';
import { beautyOptionLabel } from '../features/beauty-profile/options';
// Leaf modules, not the ../i18n barrel (see utils/paymentRequestError.ts).
import { tr, trp } from '../i18n/translate';
import type { PluralKey, TranslationKey, TranslationParams } from '../i18n/types';
import type { BeautyData } from '../types/beautyProfile';
import { hairTypeLabel, hasHairFamily } from '../constants/hairTypes';
import { formatPickList } from '../features/beauty-profile/pickList';
import type {
  MaintenanceItem,
  MaintenanceItemKind,
  MaintenanceSetupAnswers,
  ProtectiveStyle,
} from '../types/maintenance';
import { dateToYMD, toLocalDate } from './dateUtils';

export interface MaintenanceSuggestion {
  /** Stable within one build of the list, for keys and switch state. */
  id: string;
  kind: MaintenanceItemKind;
  typeKey: MaintenanceTypeKey | null;
  title: string;
  /** Null for a one-off (take-down, event). */
  repeatWeeks: number | null;
  /** "YYYY-MM-DD" */
  dueOn: string;
  /** "YYYY-MM-DD", events only. */
  eventOn: string | null;
  /** The answer this came from, e.g. "Hair type: Coily". */
  answer: string;
  /** Broad matches are opt-in when the client wants a simpler routine. */
  optional?: boolean;
}

function hasCurlsOrCoils(profile: BeautyData): boolean {
  return hasHairFamily(profile.hairType, 'Curly') || hasHairFamily(profile.hairType, 'Coily');
}

/** A saved style must stay editable even if the client's profile changes. */
export function shouldAskProtectiveStyle(profile: BeautyData, savedStyle?: ProtectiveStyle | null): boolean {
  return !!savedStyle || hasCurlsOrCoils(profile)
    || profile.hairGoals.some(goal => ['Protective styling', 'Starting or keeping locs'].includes(goal))
    || profile.treatmentHistory.some(value => ['Braids / twists', 'Locs', 'Wigs / units'].includes(value));
}

/** Setup answers before the client has given any: what "Picked for you"
 *  uses after setup, when only the Beauty Profile is in play. */
export const EMPTY_SETUP_ANSWERS: MaintenanceSetupAnswers = {
  protectiveStyle: null,
  protectiveWearWeeks: 6,
  protectiveWeeksIn: null,
  events: [],
  lastPatchTestOn: null,
};

/** How long before an event its "book by" date falls. App-chosen, not health
 *  related: it only decides when the client is prompted to book. */
export const EVENT_BOOK_BY_WEEKS = 4;

export const PROTECTIVE_STYLE_LABELS: Record<ProtectiveStyle, TranslationKey> = {
  braids: 'clientAccount.suggest.style.braids',
  twists: 'clientAccount.suggest.style.twists',
  locs: 'clientAccount.suggest.style.locs',
  wigs_weaves: 'clientAccount.suggest.style.wigsWeaves',
};

/** Translators the suggestion copy is built with: the component's `t`/`tp`
 *  (so it rebuilds on a language change), or `tr`/`trp` outside React. */
export interface SuggestionTranslate {
  t: (key: TranslationKey, params?: TranslationParams) => string;
  tp: (base: PluralKey, count: number, params?: TranslationParams) => string;
}

function addDays(from: Date, days: number): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Build the suggestion list for the setup flow's review step.
 *
 * @param profile  the client's saved Beauty Profile
 * @param answers  the setup flow's optional answers
 * @param existing items the client already has; types already covered are
 *                 not suggested again (paused items count as covered — the
 *                 client chose to keep them quiet, not to have a second one)
 * @param today    the client's local today
 */
export function buildMaintenanceSuggestions(
  profile: BeautyData,
  answers: MaintenanceSetupAnswers,
  existing: readonly MaintenanceItem[],
  today: Date,
  { t, tp }: SuggestionTranslate = { t: tr, tp: trp },
): MaintenanceSuggestion[] {
  // Titles and answers are display copy in the client's language (a chosen
  // suggestion's title is saved as the reminder's name, like one they typed).
  // The profile values they quote are stored English answers, shown through
  // their labels; every rule below still matches on the stored values.
  const opt = (value: string) => beautyOptionLabel(value, t);
  const said = (key: TranslationKey, value: string) => t(key, { value: opt(value) });
  const covered = new Set(existing.map(i => i.typeKey).filter((k): k is MaintenanceTypeKey => k !== null));
  const hasTakedown = existing.some(i => i.kind === 'takedown');
  const out: MaintenanceSuggestion[] = [];
  const offered = new Set<MaintenanceTypeKey>();

  const offer = (key: MaintenanceTypeKey, answer: string, title?: string) => {
    if (covered.has(key) || offered.has(key)) return;
    const type = getMaintenanceServiceType(key);
    if (!type) return;
    offered.add(key);
    out.push({
      id: `type:${key}`,
      kind: 'service',
      typeKey: key,
      title: title ?? maintenanceTypeLabel(type, t),
      repeatWeeks: type.defaultWeeks,
      dueOn: dateToYMD(addDays(today, type.defaultWeeks * 7)),
      eventOn: null,
      answer,
    });
  };

  // ── Hair ──────────────────────────────────────────────────────────────────
  // Give explicit goals priority over defaults, including the reason shown.
  const goals = new Set(profile.hairGoals);
  const history = new Set(profile.treatmentHistory);
  const goalAnswer = (goal: string) => said('clientAccount.suggest.answer.hairGoal', goal);
  const treatmentAnswer = (value: string) => said('clientAccount.suggest.answer.treatment', value);
  const textured = hasCurlsOrCoils(profile);
  const wavy = hasHairFamily(profile.hairType, 'Wavy');
  const simple = profile.styleRoutine === 'Quick & easy' || profile.styleVibe.includes('Low-maintenance')
    || goals.has('Low-maintenance styles');
  const locs = answers.protectiveStyle === 'locs';
  const heatFree = goals.has('Heat-free styling') || locs;
  const blowDry = (answer: string) => offer('hair_general', answer, t('maintenance.add.pick.washBlowDry'));

  const trimGoal = ['Healthy ends', 'Length retention', 'Growing out a relaxer'].find(g => goals.has(g));
  if (trimGoal) offer('trim', goalAnswer(trimGoal));
  const conditioningGoal = ['Moisture', 'Repairing damage', 'Growing out a relaxer', 'Length retention'].find(g => goals.has(g));
  if (conditioningGoal) offer('deep_conditioning', goalAnswer(conditioningGoal));
  if (!locs && (wavy || textured) && goals.has('Definition')) offer('wash_and_go', goalAnswer('Definition'));
  if (!heatFree) {
    if (textured && goals.has('Silk press / sleek looks')) {
      offer('silk_press', goalAnswer('Silk press / sleek looks'));
    } else if (!textured) {
      const stylingGoal = ['Volume', 'Thicker-looking hair', 'Frizz control', 'Silk press / sleek looks'].find(g => goals.has(g));
      if (stylingGoal) blowDry(goalAnswer(stylingGoal));
    }
  }
  if (history.has('Relaxed / permed') && !goals.has('Growing out a relaxer')) {
    offer('relaxer_touch_up', treatmentAnswer('Relaxed / permed'));
  }
  if (!goals.has('Growing out colour')) {
    const colourGoal = ['Colour / highlights', 'Covering or blending greys'].find(g => goals.has(g));
    const colourHistory = ['Coloured', 'Bleached / lightened'].find(value => history.has(value));
    if (colourGoal) offer('root_colour', goalAnswer(colourGoal));
    else if (colourHistory) offer('root_colour', treatmentAnswer(colourHistory));
  }

  // Type alone is weaker evidence than a current service or a stated goal.
  const inferred = new Set<MaintenanceSuggestion>();
  const beforeDefaults = out.length;
  if (profile.hairType.length && !locs) {
    const types = formatPickList(profile.hairType.map(value => hairTypeLabel(value, t)));
    const hairAnswer = `${t('beautyProfile.todo.hairType')}: ${types}`;
    if (textured) {
      offer('wash_and_go', hairAnswer);
      if (!heatFree) offer('silk_press', hairAnswer);
      offer('deep_conditioning', hairAnswer);
    } else if (wavy || hasHairFamily(profile.hairType, 'Straight')) {
      // Same type and title as the manual wash and blow-dry reminder.
      if (!heatFree) blowDry(hairAnswer);
      if (wavy) offer('wash_and_go', hairAnswer);
    }
    offer('trim', hairAnswer);
  }

  for (const suggestion of out.slice(beforeDefaults)) {
    if (suggestion.typeKey !== 'trim') inferred.add(suggestion);
  }

  // ── Protective style ──────────────────────────────────────────────────────
  const style = answers.protectiveStyle;
  if (style === 'locs') {
    offer('loc_retwist', t('clientAccount.suggest.answer.protectiveStyle', { value: t(PROTECTIVE_STYLE_LABELS.locs) }));
  } else if (style && answers.protectiveWeeksIn !== null && !hasTakedown) {
    const label = t(PROTECTIVE_STYLE_LABELS[style]);
    const weeksLeft = Math.max(0, answers.protectiveWearWeeks - answers.protectiveWeeksIn);
    out.push({
      id: 'takedown',
      kind: 'takedown',
      typeKey: null,
      title: t('clientAccount.suggest.takedownTitle', { style: label }),
      repeatWeeks: null,
      dueOn: dateToYMD(addDays(today, weeksLeft * 7)),
      eventOn: null,
      answer: tp('clientAccount.suggest.answer.keptIn', answers.protectiveWearWeeks, { style: label }),
    });
  }

  // ── Lashes, nails, brows, skin ────────────────────────────────────────────
  // A past "Lash extensions" treatment only counts while the client hasn't
  // told us they've stopped.
  if (profile.lashStatus === 'Currently have extensions') {
    offer('lash_infill', said('clientAccount.suggest.answer.lashes', 'Currently have extensions'));
  } else if (profile.lashStatus === 'Lash lift & tint') {
    offer('lash_lift', said('clientAccount.suggest.answer.lashes', profile.lashStatus));
  } else if (!profile.lashStatus && history.has('Lash extensions')) {
    offer('lash_infill', 'Treatment history: Lash extensions');
  } else if (profile.lashStatus === 'No extensions' && (profile.lashStyle.includes('Natural') || profile.lashStyle.includes('Lifted natural lashes'))) {
    // Natural lashes, no extensions: a lift is the bookable lash service.
    offer('lash_lift', profile.lashStyle.includes('Lifted natural lashes')
      ? said('clientAccount.suggest.answer.lashes', 'Lifted natural lashes')
      : t('clientAccount.suggest.answer.lashesNatural'));
  }
  // What they get done decides the reminder: gel and builder gel need redoing
  // every few weeks, acrylic needs infills, a pedicure is its own.
  const services = new Set(profile.nailService);
  const gel = ['Gel polish', 'BIAB / builder gel', 'Gel extensions (Gel-X)', 'Hard gel'].find(s => services.has(s));
  if (gel) offer('gel_nails', `Nails: ${gel}`);
  if (services.has('Acrylic')) offer('acrylic_infill', 'Nails: Acrylic');
  const pedi = ['Gel pedicure', 'Pedicure'].find(value => services.has(value));
  if (pedi) offer('pedicure', `Nails: ${pedi}`, pedi === 'Gel pedicure' ? opt(pedi) : undefined);
  const manicure = ['Natural manicure', 'Russian manicure', 'Japanese manicure', 'Dip powder', 'Polygel']
    .find(value => services.has(value));
  if (!gel && !services.has('Acrylic')) {
    if (manicure) {
      offer('nails_general', `Nails: ${manicure}`, opt(manicure));
    } else if (!services.has('Press-ons')) {
      const preference = [profile.nailShape, profile.nailLength, profile.nailStyle, profile.nailColours].find(values => values.length);
      if (preference) {
        const reason = `Nails: ${formatPickList(preference)}`;
        const french = profile.nailStyle.includes('French tip');
        offer('nails_general', french ? 'Nails: French tip' : reason, french ? t('maintenance.add.pick.frenchTips') : undefined);
        if (!pedi && services.size === 0 && profile.nailShape.length) {
          offer('pedicure', reason);
          const extra = out.find(s => s.typeKey === 'pedicure');
          if (extra) extra.optional = true;
        }
      }
    }
  }
  const laminated = profile.browStyle.includes('Laminated');
  const tinted = profile.browStyle.includes('Tinted');
  if (laminated) offer('brow_lamination', 'Brows: Laminated');
  if (tinted) offer('brow_tint', 'Brows: Tinted');
  if (!laminated && !tinted) {
    if (profile.browStyle.length) offer('brows_general', `Brows: ${formatPickList(profile.browStyle)}`);
    else if (profile.browCondition.length) offer('brows_general', `Brows: ${formatPickList(profile.browCondition)}`);
  }
  // Waxing is never suggested: the only related answer, "Sensitive areas", is
  // about skin sensitivity, and a treatment offered because of it is advice.
  // Clients add waxing themselves from "Add your own".
  if (profile.skinType.length) offer('facial', `Skin type: ${formatPickList(profile.skinType)}`);

  // ── Events ────────────────────────────────────────────────────────────────
  const todayYMD = dateToYMD(today);
  answers.events.forEach((event, index) => {
    const name = event.name.trim();
    if (!name || !event.date || event.date < todayYMD) return;
    const bookBy = addDays(toLocalDate(event.date), -EVENT_BOOK_BY_WEEKS * 7);
    out.push({
      id: `event:${index}`,
      kind: 'event',
      typeKey: null,
      title: name,
      repeatWeeks: null,
      dueOn: dateToYMD(bookBy) < todayYMD ? todayYMD : dateToYMD(bookBy),
      eventOn: event.date,
      answer: t('clientAccount.suggest.answer.event', { value: name }),
    });
  });

  if (simple) {
    for (const suggestion of inferred) suggestion.optional = true;
  }
  // Keep direct matches first, preserving the order within each group.
  return out.sort((a, b) => Number(!!a.optional) - Number(!!b.optional));
}

/** How a reminder the client adds themselves is timed. */
export type ReminderTiming =
  /** Every N weeks, counted from the last visit (or from today if unknown). */
  | { mode: 'repeats'; weeks: number; lastDoneOn: string | null }
  /** Getting ready for a date: due on its book-by date, never in the past. */
  | { mode: 'event'; eventOn: string }
  /** Once, on a date. */
  | { mode: 'once'; date: string };

export interface ScheduledReminder {
  kind: MaintenanceItemKind;
  repeatWeeks: number | null;
  lastDoneOn: string | null;
  /** "YYYY-MM-DD". May be in the past for a repeat whose last visit was long
   *  ago: that's honestly overdue, not something to hide. */
  dueOn: string;
  eventOn: string | null;
}

/** The dates a new client-made reminder is saved with. Pure; today is passed in. */
export function scheduleNewReminder(timing: ReminderTiming, today: Date): ScheduledReminder {
  const todayYMD = dateToYMD(today);
  switch (timing.mode) {
    case 'repeats': {
      const from = timing.lastDoneOn ? toLocalDate(timing.lastDoneOn) : today;
      return {
        kind: 'service',
        repeatWeeks: timing.weeks,
        lastDoneOn: timing.lastDoneOn,
        dueOn: dateToYMD(addDays(from, timing.weeks * 7)),
        eventOn: null,
      };
    }
    case 'event': {
      const bookBy = dateToYMD(addDays(toLocalDate(timing.eventOn), -EVENT_BOOK_BY_WEEKS * 7));
      return {
        kind: 'event',
        repeatWeeks: null,
        lastDoneOn: null,
        dueOn: bookBy < todayYMD ? todayYMD : bookBy,
        eventOn: timing.eventOn,
      };
    }
    case 'once':
      return { kind: 'service', repeatWeeks: null, lastDoneOn: null, dueOn: timing.date, eventOn: null };
  }
}
