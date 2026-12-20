// src/features/bookings/BookingSheet.tsx
// Single, full-screen flow for configuring a service booking — add-ons, date
// & time, notes, and payment option (plus promo code in add mode only). Used
// both to add a fresh service to the cart (mode="add", from
// ProviderProfileScreen) and to edit an item already in the cart
// (mode="edit", from CartScreen's per-item Edit button) — one component, one
// set of rules, instead of the two screens each owning their own copy of
// this UI.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Keyboard,
  Platform,
} from 'react-native';
import type { ScrollViewInstance, TextInputInstance } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../components/SafeArea';
import { ModernBeautyCalendar } from './ModernBeautyCalendar';
import { EmergencyBookingPrompt } from './EmergencyBookingPrompt';
import { AvailabilityService } from '../../services/AvailabilityService';
import type { EmergencyReason } from '../../services/AvailabilityService';
import type { EmergencyRequest } from '../../types/cart';
import { BookingService, DepositPolicy } from '../../services/bookingService';
import {
  getProviderBookingPoliciesById,
  getProviderDepositPoliciesByDisplayNames,
  getBeforeBookingForms,
  getProviderIdByDisplayName,
  getProviderTerms,
  ProviderDepositPolicy,
  validatePromoCode,
} from '../../services/databaseService';
import { PromoCodeRow } from './PromoCodeRow';
import { buildThemeTokens, withAlpha, isDarkColor } from '../../constants/providerThemes';
import { EMERGENCY_BOOKINGS_ENABLED } from '../../constants/featureFlags';
import type { DbPromotion } from '../../types/database';
import { buildPolicySnapshot } from '../../utils/policyDisplay';
import { policyImageUrls } from '../providers/policyImages';
import { FullImageViewer } from '../../components/FullImageViewer';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { logger } from '../../utils/logger';
import { useSystemBottomInset } from '../../utils/bottomSafeGap';
import { durationWithAddOns, formatAddOnExtraTime, type ChosenAddOn } from './addOnTime';
import { BeforeBookingQuestions } from '../intake-forms/BeforeBookingQuestions';
import {
  formsAskAboutPregnancy,
  formsForService,
  readBeforeBookingAnswers,
  type BeforeBookingAnswers,
  type BeforeBookingForm,
  type BeforeBookingResult,
} from '../intake-forms/answerRules';
import { readableSheet } from '../../constants/readableWidth';
import { localeForLanguage, useTranslation, type TranslationKey } from '../../i18n';
import { tr, trp } from '../../i18n';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Matches MultiBookingSheet's own formatShortDate — same "Wed, 12 Aug" style
// used everywhere else a booked date is summarised.
const formatShortDate = (dateStr: string): string =>
  new Date(dateStr + 'T12:00:00').toLocaleDateString(localeForLanguage(), {
    weekday: 'short', day: 'numeric', month: 'short',
  });

export type BookingStep = 'questions' | 'addons' | 'when' | 'pay' | 'confirm';

/** The three steps the progress dots count. "addons" is deliberately absent:
 *  it's conditional on the service having any, so including it would make the
 *  same booking show a different number of steps depending on the service. */
const PROGRESS_STEPS: { key: BookingStep; labelKey: TranslationKey }[] = [
  { key: 'when', labelKey: 'clientBooking.sheet.step.when' },
  { key: 'pay', labelKey: 'clientBooking.sheet.step.pay' },
  { key: 'confirm', labelKey: 'clientBooking.sheet.step.confirm' },
];

/** Slim progress indicator — shows where you are and how much is left, which
 *  is the thing a multi-step flow has to answer to not feel longer than a
 *  single scroll. Shared with MultiBookingSheet so the group flow reads as
 *  the same task, not a different corner of the app. */
export const StepProgress: React.FC<{
  current: BookingStep;
  accentColor: string;
  subColor: string;
  borderColor: string;
}> = ({ current, accentColor, subColor, borderColor }) => {
  const { t } = useTranslation();
  const activeIndex = PROGRESS_STEPS.findIndex(s => s.key === current);
  if (activeIndex < 0) return null; // "addons" — no progress shown yet
  return (
    <View style={styles.progressRow}>
      {PROGRESS_STEPS.map((s, i) => {
        const done = i < activeIndex;
        const active = i === activeIndex;
        return (
          <React.Fragment key={s.key}>
            {i > 0 && (
              <View style={[styles.progressBar, { backgroundColor: done || active ? accentColor : borderColor }]} />
            )}
            <View style={styles.progressStep}>
              <View
                style={[
                  styles.progressDot,
                  { borderColor: done || active ? accentColor : borderColor },
                  (done || active) && { backgroundColor: accentColor },
                ]}
              />
              <Text
                style={[
                  styles.progressLabel,
                  { color: active ? accentColor : subColor },
                  active && { fontWeight: '700' },
                ]}
              >
                {t(s.labelKey)}
              </Text>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
};

export interface BookingSheetAddOn {
  id: string | number;
  name: string;
  price: number;
  description?: string;
  /** Minutes this add-on adds to the appointment. */
  extraMinutes?: number;
}

export interface BookingSheetService {
  id: string | number;
  dbId?: string;
  name: string;
  price: number;
  duration: string;
  description: string;
  addOns?: BookingSheetAddOn[];
}

export interface BookingSheetResult {
  selectedAddOns: ChosenAddOn[];
  date: string;
  time: string;
  notes: string;
  isDepositOnly: boolean;
  /** Only meaningful in mode="add" — carried into the cart item as
   *  CartItem.initialPromoCode so the existing cart auto-apply picks it up. */
  promoCode?: string;
  /** Present when consultationRequired was passed in and the client picked
   *  a date/time for it in this same sheet. */
  consultationBooking?: { date: string; time: string };
  /** Frozen copy of what applied to this booking: the provider's structured
   *  policy (see BookingSheetProps.bookingPolicies) and, under `providerTerms`,
   *  their own written T&Cs when the client ticked the agree box. Absent only
   *  when the provider has neither. Built by buildPolicySnapshot(). */
  policySnapshot?: Record<string, unknown>;
  /** Present only when the chosen time is one this provider's own scheduling
   *  rules exclude and they've opted into being asked — the client accepted
   *  the "scheduling conflict" confirmation for THIS date/time. Carried onto
   *  the cart item and, from there, into prepare_checkout. */
  emergencyRequest?: EmergencyRequest;
  /** Present when the provider asks questions before booking this service
   *  and the client answered them. Saved onto the held booking straight
   *  after prepare_checkout, before payment. */
  beforeBooking?: BeforeBookingResult;
}

export interface BookingSheetProps {
  isVisible: boolean;
  onClose: () => void;
  mode: 'add' | 'edit';
  service: BookingSheetService | null;
  /** Real provider UUID when known, else display name — for availability lookups. */
  providerIdentifier: string;
  /** Provider's display name — for deposit-policy and promo *validation* lookups. */
  providerDisplayName: string;
  /** The cart's provider grouping key (CartItem.providerName) — used as the
   *  promo-preview key in mode="add"; mode="edit" has no promo entry so this
   *  just needs to be a stable string there. */
  providerKey: string;
  /** Provider's service category — narrows promo eligibility the same way
   *  CartScreen's itemPromoDiscounts does, so the add-mode preview matches. */
  providerServiceCategory?: string;
  /** The provider's live cancellation/booking policy (providers.booking_policies)
   *  — snapshotted into the result when the client agrees, so the eventual
   *  booking row remembers what was actually agreed to even if the provider
   *  edits their policy later. Caller already has this loaded (e.g.
   *  ProviderProfileScreen's own Policy tab reads the same data). */
  bookingPolicies?: Record<string, unknown> | null;
  /** Show the provider's policy pictures as a card on the last step. Only
   *  for providers using a page template; the default layout is unchanged. */
  showPolicyPagesCard?: boolean;
  adaptiveAccentColor: string;
  /** Sheet's background colour — always the caller's own content-backdrop
   *  colour (e.g. the provider's card colour, or the cart's card colour),
   *  never derived from system/app dark mode. The sheet has no light/dark
   *  fallback of its own; every caller must supply this. */
  backgroundColor: string;
  initial?:
    | {
        selectedAddOns?: ChosenAddOn[] | undefined;
        selectedDate?: string | undefined;
        selectedTime?: string | undefined;
        notes?: string | undefined;
        isDepositOnly?: boolean | undefined;
        /** An acceptance already given for this item's existing time (edit
         *  mode). Without it, reopening a request booking just to change its
         *  notes would drop the flag and the unchanged time would then be
         *  rejected by the very rule it was accepted under. */
        emergencyRequest?: EmergencyRequest | undefined;
        /** The item's before-booking answers (edit mode): shown again, and
         *  asked again when the cart was reloaded without them. */
        beforeBooking?: BeforeBookingResult | undefined;
      }
    | undefined;
  /** When set, this provider requires a consultation before this client's
   *  first real booking — the sheet shows a second Date & Time picker for
   *  it, above the main service's, and both are scheduled together on
   *  submit. Caller adds both as separate cart items. */
  consultationRequired?: BookingSheetService | null;
  /** The last step's button in mode="add". The app adds to its Cart; the
   *  website has no cart and goes straight on to paying (src/web). */
  submitLabel?: string;
  /** The provider going through their own sheet from My Profile's logo
   *  preview. They see what a client sees, except that having no free time
   *  (no hours set yet, or fully booked) doesn't stop them reaching the last
   *  step. The caller's onSubmit must not book or add anything. */
  isOwnerPreview?: boolean;
  /** How the sheet comes and goes (default slide). The website passes 'none'
   *  when it swaps this sheet for its checkout, or back, so one full-screen
   *  sheet replaces the other in place instead of sliding over the page. */
  animationType?: 'slide' | 'none';
  /** Called once the sheet is on screen. */
  onShow?: () => void;
  onSubmit: (result: BookingSheetResult) => void;
}

export const BookingSheet: React.FC<BookingSheetProps> = ({
  isVisible,
  onClose,
  mode,
  service,
  providerIdentifier,
  providerDisplayName,
  providerKey,
  providerServiceCategory,
  bookingPolicies,
  showPolicyPagesCard = false,
  adaptiveAccentColor,
  backgroundColor,
  initial,
  consultationRequired,
  submitLabel,
  isOwnerPreview = false,
  animationType = 'slide',
  onShow,
  onSubmit,
}) => {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const bottomInset = useSystemBottomInset();
  const sheetBackground = backgroundColor;
  // Every other colour in this sheet (text/sub/border/surface) is derived
  // from its own backdrop too — nothing here reads the app's light/dark
  // theme, so the sheet looks the same regardless of system appearance.
  const tokens = useMemo(
    () => buildThemeTokens(sheetBackground, sheetBackground, adaptiveAccentColor, sheetBackground),
    [sheetBackground, adaptiveAccentColor]
  );
  // Text/icons drawn ON a solid adaptiveAccentColor fill (close button,
  // submit button) can't assume white — a pale accent (e.g. the client
  // dark-mode blue-grey #E5ECF4) makes white text unreadable. Pick black or
  // white by the accent's own luminance instead of hardcoding either.
  const onAccentColor = useMemo(
    () => (isDarkColor(adaptiveAccentColor) ? '#fff' : '#1B2740'),
    [adaptiveAccentColor]
  );

  const [selectedAddOns, setSelectedAddOns] = useState<ChosenAddOn[]>([]);
  // The appointment's real length: the service plus its add-ons' extra
  // time. Everything that finds or checks a time uses this, not
  // service.duration, so a client is only offered times it fits in.
  const appointmentDuration = useMemo(
    () => durationWithAddOns(service?.duration ?? '', selectedAddOns),
    [service?.duration, selectedAddOns],
  );
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [isDepositOnly, setIsDepositOnly] = useState(false);
  const [isResolvingSlot, setIsResolvingSlot] = useState(false);
  const [depositPolicy, setDepositPolicy] = useState<ProviderDepositPolicy | undefined>(undefined);

  // Required-consultation date/time — scheduled alongside the main service
  // in this same sheet when consultationRequired is passed in.
  const [consultationDate, setConsultationDate] = useState('');
  const [consultationTime, setConsultationTime] = useState('');
  const [isResolvingConsultationSlot, setIsResolvingConsultationSlot] = useState(false);
  const consultationResolvedOnce = useRef(false);

  // mode="add" local promo preview (mode="edit" uses the real cart state via props)
  const [localPromo, setLocalPromo] = useState<DbPromotion | undefined>(undefined);

  // Guided flow. Each step asks for one kind of thing, so the client is never
  // reading a scroll of seven competing sections:
  //   addons  — optional extras (skipped entirely when the service has none)
  //   when    — date & time, plus the consultation's own date & time
  //   pay     — deposit vs full, promo code, notes
  //   confirm — the full booking read back, and the terms gate
  // "addons" stays first and stays conditional, exactly as before.
  const [step, setStep] = useState<BookingStep>('when');
  // Questions the provider asks before booking this service. Fetched as the sheet opens; when they arrive the sheet starts on them,
  // unless the client has already moved on (then the last step sends them
  // back to answer).
  const [beforeForms, setBeforeForms] = useState<BeforeBookingForm[]>([]);
  const [beforeAnswers, setBeforeAnswers] = useState<BeforeBookingAnswers>({});
  const [beforeConsent, setBeforeConsent] = useState(false);
  const beforeFetched = useRef(false);
  const beforeRequest = useRef(0);
  const serviceName = service?.name ?? '';
  const leftFirstStep = useRef(false);
  const [serviceDetailsExpanded, setServiceDetailsExpanded] = useState(false);

  const resolvedOnce = useRef(false);
  const depositFetched = useRef(false);
  const termsFetched = useRef(false);
  const fetchedPoliciesRef = useRef(false);
  const [providerTerms, setProviderTerms] = useState<{ title: string; body: string } | null>(null);
  const [showProviderTerms, setShowProviderTerms] = useState(false);
  // Agreement to the provider's OWN terms, gating add-to-cart. Separate from
  // the cart's checkout checkbox (CERVICED's Terms + cancellation policy):
  // that one is app-wide and is what records policy_accepted_at server-side,
  // this one is about this
  // provider's own document, which the client should not be able to add a
  // booking to the cart without having accepted.
  const [agreedToProviderTerms, setAgreedToProviderTerms] = useState(false);
  // A time the provider only accepts as a request. `pendingEmergency` is the
  // slot awaiting the client's answer; `emergencyRequest` is their accepted
  // answer, and is what travels to the cart. Both are cleared whenever the
  // date changes or another time is picked — a reason belongs to the time it
  // was accepted for, never to the booking in general.
  const [pendingEmergency, setPendingEmergency] = useState<{ time: string; reasons: EmergencyReason[] } | null>(null);
  const [emergencyAck, setEmergencyAck] = useState(false);
  const [emergencyRequest, setEmergencyRequest] = useState<EmergencyRequest | null>(null);
  const [showEmergencyPolicy, setShowEmergencyPolicy] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  // The provider's Emergency Booking Policy — a free-text field on
  // booking_policies, authored on PoliciesScreen. Its own document, distinct
  // from `providerTerms` (the add-to-cart T&Cs form); the client reads it in
  // the "scheduling conflict" prompt before asking for a time outside the
  // provider's normal availability. Only surfaced while EMERGENCY_BOOKINGS_
  // ENABLED is on — the prompt can't open otherwise.
  //
  // Prefer the caller's `bookingPolicies` prop; fall back to a self-fetch
  // (below) so the cart's edit-mode invocation — which passes no
  // bookingPolicies — still resolves it, the same way this sheet already
  // self-fetches `providerTerms` regardless of caller.
  const [fetchedBookingPolicies, setFetchedBookingPolicies] =
    useState<Record<string, unknown> | null>(null);
  const effectiveBookingPolicies = bookingPolicies ?? fetchedBookingPolicies;
  // Their uploaded policy pages, shown again on the last step so the client
  // has them in front of them before adding the booking. Reading only — the
  // tick that records agreement is the Terms one below and the cart's own.
  const policyPages = useMemo(() => policyImageUrls(effectiveBookingPolicies), [effectiveBookingPolicies]);
  const [showPolicyPages, setShowPolicyPages] = useState(false);
  const emergencyPolicyText =
    typeof effectiveBookingPolicies?.['emergencyBookingPolicy'] === 'string'
      ? (effectiveBookingPolicies['emergencyBookingPolicy'] as string).trim()
      : '';
  const scrollRef = useRef<ScrollViewInstance>(null);
  const notesScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollOffsetY = useRef(0);

  useEffect(() => () => {
    if (notesScrollTimer.current) clearTimeout(notesScrollTimer.current);
  }, []);

  // Notes sits closest to the pinned footer, so the keyboard can land on top
  // of it. The nudge used to be a flat 80pt, which wasn't enough when Notes was
  // low on screen — the client typed blind. Measure where the box actually is
  // against where the keyboard actually starts, and scroll by the overlap.
  const notesInputRef = useRef<TextInputInstance>(null);
  const notesFocused = useRef(false);
  const keyboardTop = useRef<number | null>(null);
  const nudgeNotesAboveKeyboard = useCallback(() => {
    if (notesScrollTimer.current) clearTimeout(notesScrollTimer.current);
    notesScrollTimer.current = setTimeout(() => {
      const top = keyboardTop.current;
      if (!notesFocused.current || top == null) return;
      notesInputRef.current?.measureInWindow((_x, y, _width, height) => {
        // The character count under the box should stay readable too.
        const overlap = y + height + 32 - top;
        if (overlap > 0) {
          scrollRef.current?.scrollTo({
            y: scrollOffsetY.current + overlap,
            animated: true,
          });
        }
      });
    }, 100);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
      keyboardTop.current = event.endCoordinates.screenY;
      nudgeNotesAboveKeyboard();
    });
    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      keyboardTop.current = null;
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [nudgeNotesAboveKeyboard]);

  // Reset/seed local state each time the sheet opens for a (possibly new) service.
  useEffect(() => {
    if (!isVisible) return;
    setSelectedAddOns(initial?.selectedAddOns ?? []);
    setSelectedDate(initial?.selectedDate ?? '');
    setSelectedTime(initial?.selectedTime ?? '');
    setNotes(initial?.notes ?? '');
    setIsDepositOnly(initial?.isDepositOnly ?? false);
    setLocalPromo(undefined);
    setConsultationDate('');
    setConsultationTime('');
    setStep((service?.addOns?.length ?? 0) > 0 ? 'addons' : 'when');
    setBeforeForms([]);
    setBeforeAnswers(initial?.beforeBooking?.answers ?? {});
    setBeforeConsent(!!initial?.beforeBooking);
    beforeFetched.current = false;
    beforeRequest.current += 1;
    leftFirstStep.current = false;
    setServiceDetailsExpanded(false);
    resolvedOnce.current = false;
    depositFetched.current = false;
    termsFetched.current = false;
    // Clear the resolved values too, not just the "fetched" refs — the sheet
    // is reused across providers (editingItem stays mounted), so without this
    // the previous provider's deposit label and T&Cs render until the refetch
    // for the new one lands, and depositPolicy?.depositOnly can force
    // isDepositOnly off a stale policy.
    setDepositPolicy(undefined);
    setProviderTerms(null);
    setAgreedToProviderTerms(false);
    setPendingEmergency(null);
    setEmergencyAck(false);
    setShowEmergencyPolicy(false);
    fetchedPoliciesRef.current = false;
    setFetchedBookingPolicies(null);
    setEmergencyRequest(initial?.emergencyRequest ?? null);
    consultationResolvedOnce.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible, service?.id]);

  // Auto-resolve the earliest available slot — no manual "Next Available"
  // button. Fires for a brand-new booking, or for an existing item that has
  // no date/time yet; never overrides a date/time the user already chose.
  useEffect(() => {
    if (!isVisible || !service || resolvedOnce.current) return;
    if (initial?.selectedDate && initial?.selectedTime) { resolvedOnce.current = true; return; }
    // Wait until the add-ons are chosen: an add-on can make the appointment
    // longer, and a time picked for the service alone may not fit it.
    if (step === 'addons') return;
    resolvedOnce.current = true;
    setIsResolvingSlot(true);
    const uuidServiceId = service.dbId && UUID_RE.test(service.dbId) ? service.dbId : undefined;
    AvailabilityService.resolveNextAvailableSlot(providerIdentifier, appointmentDuration, uuidServiceId)
      .then(slot => {
        if (slot) {
          setSelectedDate(slot.date);
          setSelectedTime(slot.time);
        }
      })
      .catch(error => logger.error('Error auto-resolving next available slot:', error))
      .finally(() => setIsResolvingSlot(false));
  }, [isVisible, service, providerIdentifier, initial?.selectedDate, initial?.selectedTime, step, appointmentDuration]);

  // Same auto-resolve, for the required consultation's own slot — always
  // resolved fresh (a consultation is never pre-filled via `initial`, it's
  // always a brand-new addition).
  useEffect(() => {
    if (!isVisible || !consultationRequired || consultationResolvedOnce.current) return;
    consultationResolvedOnce.current = true;
    setIsResolvingConsultationSlot(true);
    const uuidConsultationId = consultationRequired.dbId && UUID_RE.test(consultationRequired.dbId)
      ? consultationRequired.dbId
      : (typeof consultationRequired.id === 'string' && UUID_RE.test(consultationRequired.id) ? consultationRequired.id : undefined);
    AvailabilityService.resolveNextAvailableSlot(providerIdentifier, consultationRequired.duration, uuidConsultationId)
      .then(slot => {
        if (slot) {
          setConsultationDate(slot.date);
          setConsultationTime(slot.time);
        }
      })
      .catch(error => logger.error('Error auto-resolving consultation slot:', error))
      .finally(() => setIsResolvingConsultationSlot(false));
  }, [isVisible, consultationRequired, providerIdentifier]);

  // Fetch this one provider's deposit policy when the sheet opens.
  useEffect(() => {
    if (!isVisible || depositFetched.current) return;
    depositFetched.current = true;
    getProviderDepositPoliciesByDisplayNames([providerDisplayName])
      .then(policies => setDepositPolicy(policies[providerDisplayName]))
      .catch(() => {});
  }, [isVisible, providerDisplayName]);

  // The provider's own Terms & Conditions, if they've written any. Read-only
  // here: this is a "read before you book" surface, not an agreement step —
  // sending it as a real form the client signs is a separate feature (see
  // FUTURE_LOGIC.md). null means they haven't written any, which is normal
  // and shows nothing; a failed read is treated the same way rather than
  // blocking the booking on a document that may not exist.
  useEffect(() => {
    if (!isVisible || termsFetched.current) return;
    termsFetched.current = true;
    const resolveProviderId = UUID_RE.test(providerIdentifier)
      ? Promise.resolve(providerIdentifier)
      : getProviderIdByDisplayName(providerDisplayName);
    resolveProviderId
      .then(id => (id ? getProviderTerms(id) : null))
      .then(setProviderTerms)
      .catch(() => setProviderTerms(null));
  }, [isVisible, providerIdentifier, providerDisplayName]);

  // The provider's before-booking questions that cover this service. A failed
  // read shows none: prepare_checkout's follow-up (save_before_booking_answers)
  // still refuses a booking that needed them, with a message to answer them.
  useEffect(() => {
    if (!isVisible || !serviceName || beforeFetched.current) return;
    beforeFetched.current = true;
    // A reply for an earlier opening (another service) is dropped.
    const request = ++beforeRequest.current;
    const resolveProviderId = UUID_RE.test(providerIdentifier)
      ? Promise.resolve(providerIdentifier)
      : getProviderIdByDisplayName(providerDisplayName);
    resolveProviderId
      .then(async id => (id ? formsForService(await getBeforeBookingForms([id]), id, serviceName) : []))
      .then(forms => {
        if (request !== beforeRequest.current || forms.length === 0) return;
        setBeforeForms(forms);
        if (!leftFirstStep.current) setStep('questions');
      })
      .catch(error => logger.warn('BookingSheet: before-booking questions not loaded', error));
  }, [isVisible, serviceName, providerIdentifier, providerDisplayName]);

  const setBeforeAnswer = useCallback((formId: string, questionId: string, value: string) => {
    setBeforeAnswers(prev => ({ ...prev, [formId]: { ...(prev[formId] ?? {}), [questionId]: value } }));
  }, []);

  // What still stands between the client and booking, from the questions:
  // an answer that means it can't go ahead, one still to give, or the tick.
  const beforeRead = useMemo(() => {
    if (beforeForms.length === 0) return { problem: null as string | null };
    for (const form of beforeForms) {
      const read = readBeforeBookingAnswers(form.questions, beforeAnswers[form.id] ?? {});
      if (read.kind === 'stop') return { problem: t('clientBooking.askFirst.cantContinue') };
      if (read.kind === 'missing') return { problem: t('clientBooking.intake.pleaseAnswer', { question: read.label }) };
    }
    if (!beforeConsent) return { problem: t('clientBooking.askFirst.tickFirst') };
    return { problem: null };
  }, [beforeForms, beforeAnswers, beforeConsent, t]);

  // Self-fetch booking_policies only when the caller didn't supply them (the
  // cart's edit-mode sheet) AND the emergency flow is live — the only reader
  // of the fetched blob is the Emergency Booking Policy modal. Keeps
  // `emergencyPolicyText` correct on every path without threading a third prop
  // through two call sites.
  useEffect(() => {
    if (!EMERGENCY_BOOKINGS_ENABLED) return;
    if (!isVisible || bookingPolicies || fetchedPoliciesRef.current) return;
    fetchedPoliciesRef.current = true;
    const resolveProviderId = UUID_RE.test(providerIdentifier)
      ? Promise.resolve(providerIdentifier)
      : getProviderIdByDisplayName(providerDisplayName);
    resolveProviderId
      .then(id => (id ? getProviderBookingPoliciesById(id) : null))
      .then(setFetchedBookingPolicies)
      .catch(() => setFetchedBookingPolicies(null));
  }, [isVisible, bookingPolicies, providerIdentifier, providerDisplayName]);

  // Provider requires deposit-only (set in their business details) — the
  // client has no "pay in full" choice, so force it regardless of whatever
  // isDepositOnly started as.
  useEffect(() => {
    if (depositPolicy?.depositOnly) setIsDepositOnly(true);
  }, [depositPolicy]);

  const uuidServiceId = service?.dbId && UUID_RE.test(service.dbId) ? service.dbId : undefined;

  const toggleAddOn = useCallback((addOn: BookingSheetAddOn) => {
    setSelectedAddOns(prev => {
      const exists = prev.find(a => a.id === addOn.id);
      return exists
        ? prev.filter(a => a.id !== addOn.id)
        : [...prev, { id: addOn.id, name: addOn.name, price: addOn.price, extraMinutes: addOn.extraMinutes ?? 0 }];
    });
  }, []);

  const totalAddOnsPrice = useMemo(
    () => selectedAddOns.reduce((sum, a) => sum + a.price, 0),
    [selectedAddOns]
  );
  const subtotal = (service?.price ?? 0) + totalAddOnsPrice;

  // Local discount preview for mode="add" — mirrors CartScreen's
  // itemPromoDiscounts math so the number shown here matches what lands in
  // the cart once the item and its initialPromoCode are both there.
  const localPromoDiscount = useMemo(() => {
    if (!localPromo || !service) return 0;
    if (localPromo.service_ids?.length && !localPromo.service_ids.includes(String(service.dbId ?? service.id))) return 0;
    if (localPromo.service_category &&
        providerServiceCategory &&
        localPromo.service_category.toUpperCase() !== providerServiceCategory.toUpperCase()) return 0;
    let off = 0;
    if (localPromo.discount_percent && localPromo.discount_percent > 0) {
      off = (subtotal * localPromo.discount_percent) / 100;
    } else if (localPromo.discount_amount && localPromo.discount_amount > 0) {
      off = localPromo.discount_amount;
    }
    return Math.min(off, service.price);
  }, [localPromo, service, providerServiceCategory, subtotal]);

  const depositPolicyArg = useMemo((): DepositPolicy | number => {
    if (!depositPolicy) return 20;
    return { type: depositPolicy.depositType, amount: depositPolicy.depositAmount };
  }, [depositPolicy]);

  const effectivePrice = isDepositOnly
    ? BookingService.calculateDeposit(subtotal, depositPolicyArg)
    : subtotal - localPromoDiscount;

  // Deposit-booking summary figures — same `subtotal` basis the deposit
  // itself is calculated from, so the three numbers always reconcile.
  const summaryServiceTotal = subtotal;
  const summaryRemaining = useMemo(
    () => (isDepositOnly ? BookingService.calculateRemainingBalance(subtotal, depositPolicyArg) : 0),
    [isDepositOnly, subtotal, depositPolicyArg]
  );

  const handleLocalApplyPromo = useCallback(async (_key: string, code: string): Promise<string | null> => {
    const trimmed = code.trim();
    if (!trimmed) return t('clientBooking.sheet.promo.enterCode');
    try {
      const promo = await validatePromoCode(providerDisplayName, trimmed);
      if (!promo) return t('clientBooking.sheet.promo.invalid');
      setLocalPromo(promo);
      return null;
    } catch {
      return t('clientBooking.sheet.promo.checkFailed');
    }
  }, [providerDisplayName, t]);

  const handleLocalRemovePromo = useCallback(() => setLocalPromo(undefined), []);

  const consultationScheduleMissing = !!consultationRequired && (!consultationDate || !consultationTime);

  // Only gates mode="add": an item already in the cart cleared this gate when
  // it was added, so re-editing its date shouldn't demand the tick again.
  // Nothing to agree to when the provider hasn't written any terms.
  const providerTermsGateUnmet = mode === 'add' && !!providerTerms && !agreedToProviderTerms;

  // ── Step navigation ────────────────────────────────────────────────────
  // The order is computed, not hardcoded, so "addons" can drop out entirely
  // for a service that has none without every back/next call having to know
  // about that special case.
  // Reads service?.addOns rather than the `hasAddOns` const below, which is
  // declared after this component's early `return null` and so can't be a
  // hook dependency.
  const stepOrder = useMemo<BookingStep[]>(
    () => [
      ...(beforeForms.length > 0 ? ['questions' as const] : []),
      ...((service?.addOns?.length ?? 0) > 0 ? ['addons' as const] : []),
      'when', 'pay', 'confirm',
    ],
    [beforeForms.length, service?.addOns?.length]
  );

  // What's missing before this step can be left. null = good to continue.
  // Each step gates only its OWN requirements, so the client is told what's
  // wrong while they're still looking at it, instead of at the very end.
  const stepBlocker = useMemo((): string | null => {
    // The questions come first: nothing else matters if it can't go ahead.
    if (step === 'questions' || step === 'confirm') {
      if (beforeRead.problem) return beforeRead.problem;
    }
    // Scheduling is checked on "when" (where it's fixable) AND on "confirm"
    // (where it's committed). Re-checking at the end isn't redundant: the
    // date/time can be cleared after the client has already moved past that
    // step, which would otherwise leave an enabled "Add to Cart" that
    // silently does nothing because handleSubmit's own guard rejects it.
    if (!isOwnerPreview && (step === 'when' || step === 'confirm')) {
      if (!selectedDate || !selectedTime) return t('clientBooking.sheet.chooseDateTime');
      if (consultationScheduleMissing) return t('clientBooking.sheet.chooseConsultationTime');
    }
    // Fixable right here on "confirm", so unlike scheduling this one disables
    // the button rather than routing back to an earlier step.
    if (step === 'confirm' && providerTermsGateUnmet) return t('clientBooking.sheet.agreeToTerms');
    return null;
  }, [step, beforeRead.problem, selectedDate, selectedTime, consultationScheduleMissing, providerTermsGateUnmet, isOwnerPreview, t]);

  // Whether handleSubmit's own requirements are met right now, regardless of
  // which step is showing — used by the edit-mode "Done" shortcut so a
  // client fixing one field (e.g. just the date) isn't forced to click
  // through every remaining step to save it, as long as scheduling is
  // already valid from an earlier pass.
  const canFinishNow =
    !!selectedDate && !!selectedTime && !consultationScheduleMissing && !beforeRead.problem;

  const goToStep = useCallback((next: BookingStep) => {
    Haptics.selectionAsync().catch(() => {});
    leftFirstStep.current = true;
    setStep(next);
    // A step change is a new screen — start it at the top, or the client
    // lands mid-content carried over from the previous step's scroll.
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const handleBack = useCallback(() => {
    const i = stepOrder.indexOf(step);
    if (i > 0) goToStep(stepOrder[i - 1]!);
  }, [step, stepOrder, goToStep]);

  const handleNext = useCallback(() => {
    if (stepBlocker) return; // guarded by disabling the button too
    const i = stepOrder.indexOf(step);
    if (i >= 0 && i < stepOrder.length - 1) goToStep(stepOrder[i + 1]!);
  }, [step, stepOrder, stepBlocker, goToStep]);

  const isFirstStep = stepOrder.indexOf(step) === 0;

  // Picking a time the provider only accepts as a request doesn't schedule
  // anything yet — it opens the confirmation. The time IS set straight away
  // so the picker collapses to it as usual, but it's backed out again if the
  // client declines, since it isn't bookable on any other terms.
  const handleSelectTime = useCallback((time: string, requestReasons?: EmergencyReason[]) => {
    setSelectedTime(time);
    if (requestReasons && requestReasons.length > 0) {
      setEmergencyAck(false);
      setPendingEmergency({ time, reasons: requestReasons });
    } else {
      setPendingEmergency(null);
      setEmergencyRequest(null);
    }
  }, []);

  // A different day is a different set of rules — whatever was accepted for
  // the old date can't carry over to the new one.
  const handleSelectDate = useCallback((date: string) => {
    setSelectedDate(date);
    setPendingEmergency(null);
    setEmergencyAck(false);
    setEmergencyRequest(null);
  }, []);

  const confirmEmergency = useCallback(() => {
    if (!pendingEmergency) return;
    setEmergencyRequest({
      reasons: pendingEmergency.reasons,
      acknowledgedAt: new Date().toISOString(),
    });
    setPendingEmergency(null);
  }, [pendingEmergency]);

  const cancelEmergency = useCallback(() => {
    setSelectedTime('');
    setEmergencyRequest(null);
    setEmergencyAck(false);
    setPendingEmergency(null);
  }, []);

  // A scheduling blocker reached on the confirm step is the one case where the
  // button must stay tappable rather than disabled: what needs fixing lives on
  // an earlier step, so greying it out here would strand the client with no
  // way forward. It sends them back to "when" instead. (Terms, by contrast,
  // IS fixable right here, so that one stays disabled as normal.)
  const schedulingFixableElsewhere =
    !isOwnerPreview && step === 'confirm' && !beforeRead.problem && (!selectedDate || !selectedTime || consultationScheduleMissing);
  // The same for the questions: questions that came in after the client had
  // moved on are answered back on their own step.
  const questionsFixableElsewhere = step === 'confirm' && !!beforeRead.problem;

  const handleSubmit = useCallback(() => {
    if (!service) return;
    if (consultationScheduleMissing) return; // guarded by disabling the button too
    if (providerTermsGateUnmet) return; // ditto — the provider's own T&Cs gate
    if (beforeRead.problem) return; // ditto — the provider's before-booking questions
    // Only the forms' showing answers travel (an answer under a follow-up the
    // client backed out of is dropped).
    const beforeBooking: BeforeBookingResult | null = beforeForms.length > 0
      ? {
          answers: Object.fromEntries(beforeForms.map(f => {
            const read = readBeforeBookingAnswers(f.questions, beforeAnswers[f.id] ?? {});
            return [f.id, read.kind === 'ok' ? read.clean : {}];
          })),
          asksAboutPregnancy: formsAskAboutPregnancy(beforeForms),
        }
      : null;
    onSubmit({
      selectedAddOns,
      date: selectedDate,
      time: selectedTime,
      notes: notes.trim(),
      isDepositOnly,
      ...(mode === 'add' && localPromo?.promo_code ? { promoCode: localPromo.promo_code } : {}),
      ...(consultationRequired && consultationDate && consultationTime
        ? { consultationBooking: { date: consultationDate, time: consultationTime } }
        : {}),
      // The policy in force at booking time, recorded as fact — not as
      // consent. Agreement itself is captured once, by the cart's own
      // bundled Terms + cancellation-policy checkbox at checkout, which is
      // what hold_cart_booking_slots() records policy_accepted_at from.
      //
      // Now carries the provider's own written T&Cs too, when the client
      // ticked the box above. Previously that tick gated Add to Cart and was
      // then discarded, so a provider editing their terms afterwards left the
      // agreed version unrecoverable.
      ...(() => {
        // effectiveBookingPolicies, not the raw prop — so the self-fetched
        // blob (cart edit mode passes no bookingPolicies prop) reaches the
        // snapshot rather than being silently dropped.
        const snapshot = buildPolicySnapshot(
          effectiveBookingPolicies,
          agreedToProviderTerms ? providerTerms : null,
        );
        return snapshot ? { policySnapshot: snapshot } : {};
      })(),
      // Only when it still matches the time being submitted — a stale
      // acceptance from a time since changed must never travel.
      ...(emergencyRequest ? { emergencyRequest } : {}),
      ...(beforeBooking ? { beforeBooking } : {}),
    });
    onClose();
  }, [service, consultationScheduleMissing, providerTermsGateUnmet, beforeRead.problem, beforeForms, beforeAnswers, selectedAddOns, selectedDate, selectedTime, notes, isDepositOnly, mode, localPromo, consultationRequired, consultationDate, consultationTime, effectiveBookingPolicies, agreedToProviderTerms, providerTerms, emergencyRequest, onSubmit, onClose]);

  if (!service) return null;

  const availableAddOns = service.addOns ?? [];
  const hasAddOns = availableAddOns.length > 0;
  const showFullPaymentOption = !depositPolicy?.depositOnly;

  return (
    <Modal visible={isVisible} animationType={animationType} onShow={onShow} transparent statusBarTranslucent navigationBarTranslucent={true} onRequestClose={onClose}>
      {/* The keyboard overlays the lower payment summary. Promo code stays
          put; Notes gets only a small local nudge for typing comfort. */}
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: sheetBackground, paddingBottom: bottomInset + 16 }]}>
          <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={[styles.header, { borderBottomColor: tokens.border }]}>
          {!isFirstStep && (
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.backButtonText, { color: adaptiveAccentColor }]}>‹</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: tokens.text }]}>
              {step === 'questions'
                ? t('clientBooking.askFirst.title')
                : step === 'addons'
                ? t('clientBooking.sheet.title.chooseAddOns')
                : mode === 'add' ? t('clientBooking.sheet.title.book') : t('clientBooking.sheet.title.edit')}
            </Text>
            <TouchableOpacity
              style={styles.serviceDisclosure}
              onPress={() => setServiceDetailsExpanded(expanded => !expanded)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={tr('clientBooking.sheet.descriptionA11y', { service: service.name, price: `£${service.price}` })}
              accessibilityHint={tr(serviceDetailsExpanded ? 'clientBooking.sheet.hideDescription' : 'clientBooking.sheet.showDescription')}
              accessibilityState={{ expanded: serviceDetailsExpanded }}
            >
              <Text style={[styles.headerSubtitle, { color: tokens.sub }]} numberOfLines={2}>
                {service.name} · £{service.price}
              </Text>
              <Ionicons
                name={serviceDetailsExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={adaptiveAccentColor}
              />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.closeButton, { backgroundColor: adaptiveAccentColor }]}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Text style={[styles.closeButtonText, { color: onAccentColor }]}>✕</Text>
          </TouchableOpacity>
        </View>

        {serviceDetailsExpanded && (
          <View style={[styles.serviceDescriptionPanel, { borderBottomColor: tokens.border }]}>
            <Text style={[styles.serviceDescriptionLabel, { color: adaptiveAccentColor }]}>ABOUT THIS SERVICE</Text>
            <ScrollView style={styles.serviceDescriptionScroll} nestedScrollEnabled showsVerticalScrollIndicator>
              <Text style={[styles.serviceDescriptionText, { color: tokens.text }]}>
                {service.description?.trim() || 'No description has been added for this service yet.'}
              </Text>
            </ScrollView>
          </View>
        )}

        <StepProgress
          current={step}
          accentColor={adaptiveAccentColor}
          subColor={tokens.sub}
          borderColor={tokens.border}
        />

        <ScrollView
          ref={scrollRef}
          style={styles.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          scrollEventThrottle={16}
          onScroll={(event) => {
            scrollOffsetY.current = event.nativeEvent.contentOffset.y;
          }}
          // The footer is pinned, so leave enough room to scroll the last
          // field fully above it instead of letting it sit behind the CTA.
          contentContainerStyle={[
            styles.bodyContent,
            { paddingBottom: 180 + insets.bottom + keyboardHeight },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {step === 'questions' ? (
            <View style={styles.section}>
              <BeforeBookingQuestions
                forms={beforeForms}
                answers={beforeAnswers}
                onAnswer={setBeforeAnswer}
                consent={beforeConsent}
                onConsent={setBeforeConsent}
                providerName={providerDisplayName}
                serviceName={service.name}
                P={{
                  card: tokens.surface,
                  surface: tokens.bg,
                  bg: sheetBackground,
                  border: tokens.border,
                  text: tokens.text,
                  sub: tokens.sub,
                  accent: adaptiveAccentColor,
                  accentText: adaptiveAccentColor,
                  onAccent: onAccentColor,
                }}
              />
            </View>
          ) : step === 'addons' ? (
            <View style={styles.section}>
              {availableAddOns.map(addOn => {
                const isSelected = selectedAddOns.some(a => a.id === addOn.id);
                return (
                  <TouchableOpacity
                    key={addOn.id}
                    style={[
                      styles.addOnCard,
                      { borderColor: isSelected ? adaptiveAccentColor : tokens.border, backgroundColor: tokens.surface },
                      isSelected && { borderWidth: 2 },
                    ]}
                    onPress={() => toggleAddOn(addOn)}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.addOnName, { color: tokens.text }]}>{addOn.name}</Text>
                      {!!addOn.description && (
                        <Text style={[styles.addOnDescription, { color: tokens.sub }]}>{addOn.description}</Text>
                      )}
                    </View>
                    <View style={styles.addOnPriceColumn}>
                      <Text style={[styles.addOnPrice, { color: adaptiveAccentColor }]}>+£{addOn.price}</Text>
                      {!!addOn.extraMinutes && (
                        <Text style={[styles.addOnTime, { color: tokens.sub }]}>{formatAddOnExtraTime(addOn.extraMinutes)}</Text>
                      )}
                    </View>
                    <View
                      style={[
                        styles.addOnCheckbox,
                        { borderColor: tokens.border },
                        isSelected && { backgroundColor: adaptiveAccentColor, borderColor: adaptiveAccentColor },
                      ]}
                    >
                      {isSelected && <Text style={[styles.addOnCheckmark, { color: onAccentColor }]}>✓</Text>}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : step === 'when' ? (
            <>
              <Text style={[styles.stepQuestion, { color: tokens.text }]}>{t('clientBooking.sheet.question.when')}</Text>

              {hasAddOns && (
                <View style={styles.section}>
                  <View style={styles.summaryHeaderRow}>
                    <Text style={[styles.sectionTitle, { color: tokens.text }]}>{t('clientBooking.addOns.title')}</Text>
                    <TouchableOpacity onPress={() => goToStep('addons')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={[styles.changeLink, { color: adaptiveAccentColor }]}>{t('common.change')}</Text>
                    </TouchableOpacity>
                  </View>
                  {selectedAddOns.length > 0 ? (
                    selectedAddOns.map(a => (
                      <View key={a.id} style={styles.addOnSummaryRow}>
                        <Text style={[styles.addOnSummaryName, { color: tokens.text }]}>{a.name}</Text>
                        <Text style={[styles.addOnSummaryPrice, { color: tokens.sub }]}>
                          +£{a.price}{a.extraMinutes ? ` · ${formatAddOnExtraTime(a.extraMinutes)}` : ''}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={[styles.addOnsSummaryEmpty, { color: tokens.sub }]}>{t('clientBooking.sheet.noAddOns')}</Text>
                  )}
                </View>
              )}

              {consultationRequired && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: tokens.text }]}>{t('clientBooking.sheet.consultation.title')}</Text>
                  <Text style={[styles.consultationNotice, { color: tokens.sub }]}>
                    {t('clientBooking.sheet.consultation.notice', { service: consultationRequired.name, price: `£${consultationRequired.price}` })}
                  </Text>
                  {isResolvingConsultationSlot && (
                    <View style={styles.resolvingRow}>
                      <ActivityIndicator size="small" color={adaptiveAccentColor} />
                      <Text style={[styles.resolvingText, { color: tokens.sub }]}>{t('clientBooking.sheet.consultation.finding')}</Text>
                    </View>
                  )}
                  <ModernBeautyCalendar
                    selectedDate={consultationDate}
                    onDateSelect={setConsultationDate}
                    onTimeSelect={setConsultationTime}
                    selectedTime={consultationTime}
                    providerName={providerIdentifier}
                    serviceDuration={consultationRequired.duration}
                    accentColor={adaptiveAccentColor}
                    textColor={tokens.text}
                    subColor={tokens.sub}
                    surfaceColor={tokens.surface}
                    {...(consultationRequired.dbId && UUID_RE.test(consultationRequired.dbId) ? { serviceId: consultationRequired.dbId } : {})}
                  />
                </View>
              )}

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: tokens.text }]}>
                  {consultationRequired ? t('clientBooking.sheet.dateTimeFor', { service: service.name }) : t('clientBooking.sheet.dateTime')}
                </Text>
                {isResolvingSlot && (
                  <View style={styles.resolvingRow}>
                    <ActivityIndicator size="small" color={adaptiveAccentColor} />
                    <Text style={[styles.resolvingText, { color: tokens.sub }]}>{t('clientBooking.sheet.findingEarliest')}</Text>
                  </View>
                )}
                <ModernBeautyCalendar
                  selectedDate={selectedDate}
                  onDateSelect={handleSelectDate}
                  onTimeSelect={handleSelectTime}
                  selectedTime={selectedTime}
                  allowRequests={EMERGENCY_BOOKINGS_ENABLED}
                  providerLabel={providerDisplayName}
                  providerName={providerIdentifier}
                  serviceDuration={appointmentDuration}
                  accentColor={adaptiveAccentColor}
                  textColor={tokens.text}
                  subColor={tokens.sub}
                  surfaceColor={tokens.surface}
                  {...(uuidServiceId ? { serviceId: uuidServiceId } : {})}
                />
              </View>
            </>
          ) : step === 'pay' ? (
            <>
              <Text style={[styles.stepQuestion, { color: tokens.text }]}>{t('clientBooking.sheet.question.pay')}</Text>

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: tokens.text }]}>{t('clientBooking.sheet.payment')}</Text>
                <View style={styles.paymentButtons}>
                  {showFullPaymentOption && (
                    <TouchableOpacity
                      style={[
                        styles.paymentOptionButton,
                        { backgroundColor: tokens.surface },
                        !isDepositOnly && { backgroundColor: withAlpha(adaptiveAccentColor, 0.14), borderColor: adaptiveAccentColor },
                      ]}
                      onPress={() => setIsDepositOnly(false)}
                    >
                      <Text style={[styles.paymentOptionText, { color: tokens.sub }, !isDepositOnly && { color: adaptiveAccentColor, fontWeight: '700' }]}>
                        {t('clientBooking.sheet.payFull')}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {(showFullPaymentOption ? depositPolicy?.depositAvailable !== false : true) && (
                    <TouchableOpacity
                      style={[
                        styles.paymentOptionButton,
                        { backgroundColor: tokens.surface },
                        isDepositOnly && { backgroundColor: withAlpha(adaptiveAccentColor, 0.14), borderColor: adaptiveAccentColor },
                      ]}
                      onPress={() => setIsDepositOnly(true)}
                      activeOpacity={showFullPaymentOption ? 0.7 : 1}
                      disabled={!showFullPaymentOption}
                    >
                      <Text style={[styles.paymentOptionText, { color: tokens.sub }, isDepositOnly && { color: adaptiveAccentColor, fontWeight: '700' }]}>
                        {depositPolicy
                          ? depositPolicy.depositType === 'fixed'
                            ? t('clientBooking.sheet.payDepositAmount', { amount: `£${depositPolicy.depositAmount}` })
                            : t('clientBooking.sheet.payDepositPercent', { percent: depositPolicy.depositAmount })
                          : t('clientBooking.sheet.payDepositPercent', { percent: 20 })}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                {/* Whichever single option a provider offers, say why it's
                    the only one — a lone unexplained button reads as a bug or
                    a missing choice, not as the provider's policy. */}
                {!showFullPaymentOption && (
                  <Text style={[styles.depositOnlyNotice, { color: tokens.sub }]}>
                    {t('clientBooking.sheet.depositRequired')}
                  </Text>
                )}
                {showFullPaymentOption && depositPolicy?.depositAvailable === false && (
                  <Text style={[styles.depositOnlyNotice, { color: tokens.sub }]}>
                    {t('clientBooking.sheet.noDeposits')}
                  </Text>
                )}
                {isDepositOnly && (
                  <Text style={[styles.depositRemainingText, { color: tokens.sub }]}>
                    {t('clientBooking.sheet.remainingPayAtAppointment', { amount: `£${BookingService.calculateRemainingBalance(subtotal, depositPolicyArg).toFixed(2)}` })}
                  </Text>
                )}
                {/* The provider's own "Note to clients" from Payments, in their words. */}
                {!!depositPolicy?.depositNote && (
                  <Text style={[styles.depositNoteText, { color: tokens.sub }]}>{depositPolicy.depositNote}</Text>
                )}
              </View>

              {/* Promo entry only on the add flow (from the provider profile) —
                  the cart itself has no promo code input; a code carried in
                  via CartItem.initialPromoCode still auto-applies there. */}
              {mode === 'add' && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: tokens.text }]}>{t('clientBooking.sheet.promo.title')}</Text>
                  <PromoCodeRow
                    providerKey={providerKey}
                    {...(localPromo !== undefined ? { appliedPromo: localPromo } : {})}
                    discount={localPromoDiscount}
                    onApply={handleLocalApplyPromo}
                    onRemove={handleLocalRemovePromo}
                    borderColor={tokens.border}
                    surfaceColor={tokens.surface}
                    textColor={tokens.text}
                    subColor={tokens.sub}
                    accentColor={adaptiveAccentColor}
                  />
                </View>
              )}

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: tokens.text }]}>{t('clientBooking.sheet.notes.title')}</Text>
                <TextInput
                  ref={notesInputRef}
                  style={[styles.notesInput, { borderColor: tokens.border, color: tokens.text, backgroundColor: tokens.surface }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder={t('clientBooking.sheet.notes.placeholder')}
                  placeholderTextColor={tokens.sub}
                  multiline
                  numberOfLines={4}
                  maxLength={500}
                  onFocus={() => {
                    // Notes sits closest to the payment summary. Lift just
                    // this box clear of the keyboard when typing starts,
                    // without moving promo code or avoiding the keyboard
                    // across the whole sheet. When the keyboard is already up
                    // (coming from another field) no show event follows, so
                    // nudge from here; otherwise the show event does it.
                    notesFocused.current = true;
                    nudgeNotesAboveKeyboard();
                  }}
                  onBlur={() => {
                    notesFocused.current = false;
                  }}
                />
                <Text style={[styles.characterCount, { color: tokens.sub }]}>{t('clientBooking.sheet.notes.count', { count: notes.length, max: 500 })}</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={[styles.stepQuestion, { color: tokens.text }]}>{t('clientBooking.sheet.question.confirm')}</Text>

              {service && (
                <View style={styles.section}>
                  <View style={styles.summaryHeaderRow}>
                    <Text style={[styles.sectionTitle, { color: tokens.text, marginBottom: 0 }]}>{t('clientBooking.sheet.summary')}</Text>
                    {/* The confirm step is where a mistake gets noticed, so
                        it has to offer a way back to the step that owns it
                        rather than making the client hunt for the ‹ button. */}
                    <TouchableOpacity onPress={() => goToStep('when')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={[styles.changeLink, { color: adaptiveAccentColor }]}>{t('clientBooking.sheet.changeTime')}</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={[styles.summaryItemRow, { marginTop: 12 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.summaryItemName, { color: tokens.text }]}>{service.name}</Text>
                      <Text style={[styles.summaryItemDateTime, { color: tokens.sub }]}>
                        {selectedDate && selectedTime ? t('clientBooking.sheet.dateAtTime', { date: formatShortDate(selectedDate), time: selectedTime }) : t('clientBooking.sheet.notScheduled')}
                      </Text>
                    </View>
                    <Text style={[styles.summaryItemPrice, { color: adaptiveAccentColor }]}>£{(service.price ?? 0).toFixed(2)}</Text>
                  </View>
                  {/* Add-ons are itemised here rather than folded into the
                      service price — the summary shouldn't show a number the
                      client can't account for. */}
                  {selectedAddOns.map(a => (
                    <View key={a.id} style={styles.summaryAddOnRow}>
                      <Text style={[styles.summaryAddOnName, { color: tokens.sub }]}>
                        + {a.name}
                      </Text>
                      <Text style={[styles.summaryAddOnPrice, { color: tokens.sub }]}>£{a.price.toFixed(2)}</Text>
                    </View>
                  ))}
                  {consultationRequired && (
                    <View style={styles.summaryItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.summaryItemName, { color: tokens.text }]}>{consultationRequired.name}</Text>
                        <Text style={[styles.summaryItemDateTime, { color: tokens.sub }]}>
                          {consultationDate && consultationTime ? t('clientBooking.sheet.dateAtTime', { date: formatShortDate(consultationDate), time: consultationTime }) : t('clientBooking.sheet.notScheduled')}
                        </Text>
                      </View>
                      <Text style={[styles.summaryItemPrice, { color: adaptiveAccentColor }]}>£{consultationRequired.price.toFixed(2)}</Text>
                    </View>
                  )}
                  {/* On a deposit booking the service total and what's left to
                      settle with the provider are context the footer can't
                      show. The amount being charged now is NOT repeated here —
                      the footer owns that number, so there's exactly one
                      "what am I paying" figure in the sheet. */}
                  {isDepositOnly && (
                    <>
                      <View style={[styles.summaryDivider, { backgroundColor: tokens.border }]} />
                      <View style={styles.summaryAddOnRow}>
                        <Text style={[styles.summaryAddOnName, { color: tokens.sub }]}>{t('clientBooking.sheet.serviceTotal')}</Text>
                        <Text style={[styles.summaryAddOnPrice, { color: tokens.sub }]}>£{summaryServiceTotal.toFixed(2)}</Text>
                      </View>
                      <View style={styles.summaryAddOnRow}>
                        <Text style={[styles.summaryAddOnName, { color: tokens.sub }]}>{t('clientBooking.sheet.remainingAtAppointment')}</Text>
                        <Text style={[styles.summaryAddOnPrice, { color: tokens.sub }]}>£{summaryRemaining.toFixed(2)}</Text>
                      </View>
                    </>
                  )}
                </View>
              )}

              {/* Carried onto the confirm step so the client isn't reminded
                  only in a modal they dismissed several taps ago — what
                  they're adding to the cart is a request, and that has to be
                  visible at the moment they add it. */}
              {emergencyRequest && (
                <View style={[styles.emergencyNotice, { borderColor: withAlpha(adaptiveAccentColor, 0.5) }]}>
                  <Text style={[styles.emergencyNoticeTitle, { color: tokens.text }]}>
                    {t('clientBooking.sheet.emergency.title', { provider: providerDisplayName })}
                  </Text>
                  <Text style={[styles.emergencyNoticeText, { color: tokens.sub }]}>
                    {t('clientBooking.sheet.emergency.text', { provider: providerDisplayName })}
                  </Text>
                </View>
              )}

              {showPolicyPagesCard && policyPages.length > 0 && (
                <TouchableOpacity
                  style={[styles.policyPeek, { backgroundColor: withAlpha(tokens.text, 0.05), borderColor: tokens.border }]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setShowPolicyPages(true);
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={tr('clientBooking.sheet.policyA11y', { name: providerDisplayName, pages: trp('clientBooking.sheet.pages', policyPages.length) })}
                >
                  <View style={styles.policyPeekStack}>
                    {policyPages.length > 1 ? (
                      <Image source={{ uri: policyPages[1]! }} style={[styles.policyPeekThumb, styles.policyPeekThumbBack]} contentFit="cover" contentPosition="top" transition={0} />
                    ) : null}
                    <Image source={{ uri: policyPages[0]! }} style={styles.policyPeekThumb} contentFit="cover" contentPosition="top" transition={0} />
                  </View>
                  <View style={styles.policyPeekText}>
                    <Text style={[styles.policyPeekTitle, { color: tokens.text }]} numberOfLines={1}>
                      {tr('clientBooking.sheet.policyTitle', { name: providerDisplayName })}
                    </Text>
                    <Text style={[styles.policyPeekSub, { color: tokens.sub }]}>
                      {tr('clientBooking.sheet.policyWorthReading')}
                    </Text>
                    <Text style={[styles.policyPeekLink, { color: adaptiveAccentColor }]}>
                      {policyPages.length === 1 ? tr('clientBooking.sheet.readPage') : tr('clientBooking.sheet.readPages', { count: policyPages.length })}
                    </Text>
                  </View>
                  <Text style={[styles.policyPeekChevron, { color: tokens.sub }]}>›</Text>
                </TouchableOpacity>
              )}

              {/* Shown whether or not there's a structured booking policy — a
                  provider can have written terms without having filled one in.
                  The tick is what gates Add to Cart; it records agreement for
                  this sheet only (the cart's checkout checkbox is still what
                  records policy_accepted_at on the booking). Sending these as a
                  signable form is the follow-on feature (FUTURE_LOGIC.md). */}
              {providerTerms && (
                <View style={styles.providerTermsBlock}>
                  <TouchableOpacity
                    style={styles.providerTermsLinkRow}
                    onPress={() => setShowProviderTerms(true)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.providerTermsLink, { color: adaptiveAccentColor }]}>
                      {t('clientBooking.sheet.terms.read', { provider: providerDisplayName })}
                    </Text>
                  </TouchableOpacity>

                  {mode === 'add' && (
                    <TouchableOpacity
                      style={styles.providerTermsAgreeRow}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setAgreedToProviderTerms(prev => !prev);
                      }}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: agreedToProviderTerms }}
                      accessibilityLabel={t('clientBooking.sheet.terms.agreeA11y', { provider: providerDisplayName })}
                    >
                      <View
                        style={[
                          styles.addOnCheckbox,
                          { borderColor: tokens.border },
                          agreedToProviderTerms && { backgroundColor: adaptiveAccentColor, borderColor: adaptiveAccentColor },
                        ]}
                      >
                        {agreedToProviderTerms && <Text style={[styles.addOnCheckmark, { color: onAccentColor }]}>✓</Text>}
                      </View>
                      <Text style={[styles.providerTermsAgreeText, { color: tokens.text }]}>
                        {t('clientBooking.sheet.terms.agree', { provider: providerDisplayName })}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              borderTopColor: tokens.border,
              backgroundColor: sheetBackground,
              // The sheet's own paddingBottom (bottomInset + 16, above)
              // already clears the home indicator / Android gesture bar —
              // adding insets.bottom again here double-counted it and
              // pushed the buttons noticeably higher than intended.
              bottom: 0,
            },
          ]}
        >
          {step === 'addons' ? (
            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: adaptiveAccentColor }]}
              onPress={() => goToStep('when')}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t('clientBooking.sheet.nextA11y')}
            >
              <Text style={[styles.submitButtonText, { color: onAccentColor }]}>{t('common.next')}</Text>
            </TouchableOpacity>
          ) : (
            <>
              {/* Deliberately NOT on the "when" step. Picking a time is a
                  question about the diary, and a price — "Deposit due now"
                  most of all — sitting under it answers a question nobody
                  asked yet, and reads as though choosing a time is what
                  charges them. It appears from "pay" onward, which is the
                  step that actually asks how they want to pay, so the number
                  still never arrives as a surprise at the end.

                  On a deposit booking this is the deposit, not the service
                  total, so it must not be labelled "Total" — the rest is
                  still owed to the provider at the appointment. */}
              {step !== 'when' && step !== 'questions' && (
                <View style={styles.totalRow}>
                  <Text style={[styles.totalLabel, { color: tokens.text }]}>
                    {isDepositOnly ? t('clientBooking.sheet.depositDueNow') : t('clientBooking.sheet.total')}
                  </Text>
                  <Text style={[styles.totalPrice, { color: adaptiveAccentColor }]}>£{effectivePrice.toFixed(2)}</Text>
                </View>
              )}

              {/* On the last step this commits the booking; before that it
                  just advances. Either way the label says what will happen,
                  and a blocker replaces it with what's missing. */}
              <View style={styles.footerButtonRow}>
                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    { backgroundColor: adaptiveAccentColor },
                    !!stepBlocker && styles.submitButtonDisabled,
                  ]}
                  onPress={
                    questionsFixableElsewhere
                      ? () => goToStep('questions')
                      : schedulingFixableElsewhere
                      ? () => goToStep('when')
                      : step === 'confirm'
                      ? handleSubmit
                      : handleNext
                  }
                  activeOpacity={0.8}
                  disabled={!!stepBlocker && !schedulingFixableElsewhere && !questionsFixableElsewhere}
                >
                  <Text style={[styles.submitButtonText, { color: onAccentColor }]}>
                    {questionsFixableElsewhere
                      ? t('clientBooking.askFirst.answerFirst')
                      : schedulingFixableElsewhere
                      ? t('clientBooking.sheet.chooseDateTime')
                      : stepBlocker
                      ? stepBlocker
                      : step === 'confirm'
                      ? (mode === 'add'
                          ? (submitLabel ?? (emergencyRequest ? 'Add Request to Cart' : 'Add to Cart'))
                          : 'Save Changes')
                      : 'Continue'}
                  </Text>
                </TouchableOpacity>

                {/* Editing an existing cart item is a correction to one
                    field, not a fresh multi-step booking — once whatever's
                    already set is valid (date/time picked, terms already
                    agreed from the original add-to-cart), the client should
                    be able to bail out and save right here instead of being
                    walked through "pay"/"confirm" again just to re-confirm
                    choices they aren't changing. Not shown in "add" mode,
                    where there's nothing yet to save until confirm. */}
                {mode === 'edit' && step !== 'confirm' && canFinishNow && (
                  <TouchableOpacity
                    style={[styles.submitButton, styles.doneButton, { borderColor: adaptiveAccentColor }]}
                    onPress={handleSubmit}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.submitButtonText, { color: adaptiveAccentColor }]}>{t('common.done')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </View>
          </SafeAreaView>
        </View>
      </View>

      {/* Same nesting rule as the terms sheet below: rendered inside the
          sheet's own Modal so the confirmation lands ON the booking sheet,
          and opening the provider's policy from it lands on top of BOTH. */}
      {pendingEmergency && (
        <EmergencyBookingPrompt
          visible
          providerName={providerDisplayName}
          date={selectedDate}
          time={pendingEmergency.time}
          reasons={pendingEmergency.reasons}
          hasPolicy={!!emergencyPolicyText}
          onReadPolicy={() => setShowEmergencyPolicy(true)}
          acknowledged={emergencyAck}
          onToggleAcknowledged={() => setEmergencyAck(prev => !prev)}
          onConfirm={confirmEmergency}
          onCancel={cancelEmergency}
          accentColor={adaptiveAccentColor}
          backgroundColor={sheetBackground}
          textColor={tokens.text}
          subColor={tokens.sub}
        />
      )}

      {/* Nested inside the sheet's own Modal so it lands on top of it rather
          than replacing it — the client is mid-booking and goes straight back
          to where they were. */}
      <Modal
        visible={showProviderTerms}
        animationType="slide"
        transparent statusBarTranslucent navigationBarTranslucent
        onRequestClose={() => setShowProviderTerms(false)}
      >
        <View style={styles.termsOverlay}>
          <View style={[styles.termsSheet, { backgroundColor: sheetBackground, paddingBottom: bottomInset + 16 }]}>
            <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
              <View style={[styles.termsHeader, { borderBottomColor: tokens.border }]}>
                <Text style={[styles.termsTitle, { color: tokens.text }]} numberOfLines={1}>
                  {providerTerms?.title ?? t('clientBooking.sheet.terms.title')}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowProviderTerms(false)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={t('clientBooking.sheet.terms.closeA11y')}
                >
                  <Text style={[styles.termsClose, { color: tokens.sub }]}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView contentContainerStyle={styles.termsBody}>
                <Text style={[styles.termsBodyText, { color: tokens.text }]}>
                  {providerTerms?.body ?? ''}
                </Text>
                <Text style={[styles.termsFootnote, { color: tokens.sub }]}>
                  {t('clientBooking.sheet.terms.footnote', { provider: providerDisplayName })}
                </Text>
              </ScrollView>
            </SafeAreaView>
          </View>
        </View>
      </Modal>

      {/* Their policy pages, from the card on the last step. A sibling of the
          sheet's Modal, like the Emergency Booking Policy below. */}
      <FullImageViewer
        uris={policyPages}
        visible={showPolicyPages}
        onClose={() => setShowPolicyPages(false)}
        label={tr('clientBooking.policyDocument')}
      />

      {/* The provider's Emergency Booking Policy — a separate document from
          their Terms & Conditions above. Opened from the "scheduling conflict"
          prompt, so it lands on top of both the sheet and that prompt. */}
      <Modal
        visible={showEmergencyPolicy}
        animationType="slide"
        transparent statusBarTranslucent navigationBarTranslucent
        onRequestClose={() => setShowEmergencyPolicy(false)}
      >
        <View style={styles.termsOverlay}>
          <View style={[styles.termsSheet, { backgroundColor: sheetBackground, paddingBottom: bottomInset + 16 }]}>
            <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
              <View style={[styles.termsHeader, { borderBottomColor: tokens.border }]}>
                <Text style={[styles.termsTitle, { color: tokens.text }]} numberOfLines={1}>
                  {t('clientBooking.sheet.emergencyPolicy.title')}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowEmergencyPolicy(false)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={t('clientBooking.sheet.emergencyPolicy.closeA11y')}
                >
                  <Text style={[styles.termsClose, { color: tokens.sub }]}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView contentContainerStyle={styles.termsBody}>
                <Text style={[styles.termsBodyText, { color: tokens.text }]}>
                  {emergencyPolicyText}
                </Text>
                <Text style={[styles.termsFootnote, { color: tokens.sub }]}>
                  {t('clientBooking.sheet.emergencyPolicy.footnote', { provider: providerDisplayName })}
                </Text>
              </ScrollView>
            </SafeAreaView>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  emergencyNotice: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 20 },
  emergencyNoticeTitle: { fontSize: 14, fontWeight: '700', marginBottom: 5 },
  emergencyNoticeText: { fontSize: 12, lineHeight: 17 },
  // Dimmed backdrop + rounded sheet sliding up from the bottom — same
  // transparent-overlay idiom as CartScreen's PaymentModal, instead of an
  // opaque full-screen pageSheet.
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  // On the website (the /@handle page) the sheet fills the whole height, top
  // to bottom, with square corners. On a computer it is as wide as the page
  // under it rather than the whole window. The app keeps its rounded sheet
  // with the page showing above it.
  sheet: {
    flex: 1, width: '100%', overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { maxWidth: 480 }
      : { ...readableSheet, marginTop: 100, borderTopLeftRadius: 24, borderTopRightRadius: 24 }),
  },
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: { width: 28, alignItems: 'flex-start', justifyContent: 'center', marginRight: 4 },
  backButtonText: { fontSize: 28, fontWeight: '300', lineHeight: 28 },
  headerTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 18 },
  headerSubtitle: { fontSize: 13, flexShrink: 1 },
  serviceDisclosure: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4, paddingVertical: 4, paddingRight: 8 },
  serviceDescriptionPanel: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  serviceDescriptionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 7 },
  serviceDescriptionScroll: { maxHeight: 180 },
  serviceDescriptionText: { fontSize: 13, lineHeight: 20 },
  closeButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  closeButtonText: { fontSize: 15, fontWeight: '700' },
  body: { flex: 1 },
  bodyContent: { padding: 20, paddingBottom: 40 },
  section: { marginBottom: 26 },
  sectionTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 15, marginBottom: 12 },
  summaryHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  changeLink: { fontSize: 13, fontWeight: '700' },
  addOnSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  addOnSummaryName: { flex: 1, fontSize: 14 },
  addOnSummaryPrice: { fontSize: 13, fontWeight: '600' },
  addOnsSummaryEmpty: { fontSize: 13 },
  addOnCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 10,
  },
  addOnName: { fontSize: 14, fontWeight: '600' },
  addOnDescription: { fontSize: 12, marginTop: 2 },
  addOnPrice: { fontSize: 13, fontWeight: '700' },
  addOnPriceColumn: { alignItems: 'flex-end', marginLeft: 12, marginRight: 10 },
  addOnTime: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  addOnCheckbox: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  addOnCheckmark: { fontSize: 12, fontWeight: '700' },
  providerTermsBlock: { marginTop: 4 },
  providerTermsLinkRow: { paddingVertical: 10 },
  providerTermsLink: { fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
  providerTermsAgreeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  providerTermsAgreeText: { flex: 1, fontSize: 13, lineHeight: 19 },
  termsOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', alignItems: 'center' },
  // The website opens everything on a provider's page full screen, in the
  // page's own width, like the booking sheet itself (owner, 2026-12-02).
  termsSheet: {
    width: '100%', overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { height: '100%', maxWidth: 480 }
      : { ...readableSheet, height: '85%', borderTopLeftRadius: 22, borderTopRightRadius: 22 }),
  },
  termsHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  termsTitle: { flex: 1, fontSize: 17, fontWeight: '700', marginRight: 12 },
  termsClose: { fontSize: 18, fontWeight: '600' },
  termsBody: { paddingHorizontal: 20, paddingVertical: 18, paddingBottom: 40 },
  termsBodyText: { fontSize: 14, lineHeight: 21 },
  termsFootnote: { fontSize: 12, lineHeight: 18, marginTop: 22, fontStyle: 'italic' },
  resolvingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  resolvingText: { fontSize: 13 },
  consultationNotice: { fontSize: 13, lineHeight: 18, marginBottom: 12 },
  // The one question each step is asking. Sets the step's purpose before any
  // controls appear, so the client reads an intent rather than a form.
  stepQuestion: {
    fontFamily: 'BakbakOne-Regular', fontSize: 20,
    letterSpacing: -0.3, marginBottom: 22,
  },

  // ── Step progress ───────────────────────────────────────────────────
  progressRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20, paddingTop: 14, paddingBottom: 2,
  },
  progressStep:  { alignItems: 'center', gap: 5 },
  progressDot:   { width: 11, height: 11, borderRadius: 6, borderWidth: 1.5 },
  progressLabel: { fontSize: 10, fontWeight: '500' },
  // Sits level with the dots, not the labels below them.
  progressBar:   { height: 1.5, width: 34, marginHorizontal: 7, marginBottom: 15 },

  notesInput: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, fontSize: 14, minHeight: 90, textAlignVertical: 'top' },
  characterCount: { fontSize: 11, textAlign: 'right', marginTop: 6 },
  paymentButtons: { flexDirection: 'row', gap: 10 },
  paymentOptionButton: { flex: 1, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', paddingVertical: 12, alignItems: 'center' },
  paymentOptionText: { fontSize: 13, fontWeight: '600' },
  depositNoteText: { fontSize: 13, lineHeight: 18, marginTop: 8 },
  depositOnlyNotice: { fontSize: 13, lineHeight: 18 },
  depositRemainingText: { fontSize: 12, marginTop: 4 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 20,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  totalLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 16 },
  totalPrice: { fontFamily: 'BakbakOne-Regular', fontSize: 20, fontWeight: 'bold' },
  summaryAddOnRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2, paddingLeft: 12 },
  summaryAddOnName: { fontSize: 12, flex: 1, marginRight: 8 },
  summaryAddOnPrice: { fontSize: 12 },
  summaryItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  summaryItemName: { fontSize: 14, fontWeight: '600' },
  summaryItemDateTime: { fontSize: 12, marginTop: 2 },
  summaryItemPrice: { fontSize: 14, fontWeight: '700' },
  summaryDivider: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
  footerButtonRow: { flexDirection: 'row', gap: 10 },
  submitButton: {
    minHeight: 52,
    borderRadius: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  doneButton: { backgroundColor: 'transparent', borderWidth: 1.5 },
  submitButtonDisabled: { opacity: 0.5 },
  policyPeek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 16,
  },
  policyPeekStack: { width: 58, height: 76 },
  policyPeekThumb: {
    position: 'absolute',
    left: 0,
    top: 4,
    width: 50,
    height: 70,
    borderRadius: 6,
    backgroundColor: 'rgba(127,127,127,0.15)',
  },
  policyPeekThumbBack: { left: 8, top: 0, transform: [{ rotate: '6deg' }], opacity: 0.85 },
  policyPeekText: { flex: 1, gap: 2 },
  policyPeekTitle: { fontSize: 14, fontWeight: '700' },
  policyPeekSub: { fontSize: 12 },
  policyPeekLink: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  policyPeekChevron: { fontSize: 22 },
  submitButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    fontWeight: 'bold',
    lineHeight: 20,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
