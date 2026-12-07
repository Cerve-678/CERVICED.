// src/features/bookings/MultiBookingSheet.tsx
// Booking flow for several services from one provider at once — used when
// the client multi-selects services on ProviderProfileScreen and taps
// "Book". Every selected service is shown together, and by default they're
// scheduled as one group on a single day the client picks via the same
// ModernBeautyCalendar used everywhere else in the app — no automatic day
// finder, the client always drives the calendar themselves, same as a
// normal single-service booking. Once a day is picked, the group's times
// are chain-fit back-to-back via AvailabilityService.findAllBackToBackSlots,
// with the client picking which of the fitting start times to use.
// Any individual service can be pulled out of the group via its own
// "Schedule separately" checkbox, which gives it its own independent
// calendar (own date and time), exactly like BookingSheet's single-service
// flow — for when the client wants one service on a different day.
// Add-ons are first decided before this sheet ever opens — a popup on
// ProviderProfileScreen shown the moment a service with add-ons gets
// selected — but stay editable here too via the same popup (AddOnPickerModal),
// opened from an "Edit"/"Add extras" link under each service on the "when"
// step, so a client doesn't have to back out of the sheet to change their
// mind. Deposit policy and the resulting notes/payment choice are shared across
// the whole group — they're the same provider for every item.
// Deliberately does not handle promo codes (BookingSheet's promo entry is
// single-service, mode="add"-only logic not part of this flow).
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
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from '../../components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import { ModernBeautyCalendar } from './ModernBeautyCalendar';
import { EmergencyBookingPrompt } from './EmergencyBookingPrompt';
import type { EmergencyRequest } from '../../types/cart';
import {
  AvailabilityService,
  type BackToBackSlot,
  type EmergencyReason,
} from '../../services/AvailabilityService';
import type { DepositPolicy } from '../../services/bookingService';
import { depositForBookings } from '../cart/pricing';
import {
  getProviderDepositPoliciesByDisplayNames,
  getProviderIdByDisplayName,
  getProviderTerms,
  ProviderDepositPolicy,
} from '../../services/databaseService';
import { buildThemeTokens, withAlpha, isDarkColor } from '../../constants/providerThemes';
import { EMERGENCY_BOOKINGS_ENABLED } from '../../constants/featureFlags';
import { buildPolicySnapshot } from '../../utils/policyDisplay';
import { logger } from '../../utils/logger';
import * as Haptics from 'expo-haptics';
import type { BookingSheetService } from './BookingSheet';
import { StepProgress } from './BookingSheet';
import { AddOnPickerModal } from './AddOnPickerModal';
import { durationWithAddOns, type ChosenAddOn } from './addOnTime';
import { useSystemBottomInset } from '../../utils/bottomSafeGap';
import { readableSheet } from '../../constants/readableWidth';
import { localeForLanguage, tr, useTranslation } from '../../i18n';

/** Mirrors the single-service sheet's three shared steps. Add-ons are no
 *  longer a step here at all — they're decided per-service at selection
 *  time (a popup shown the moment a service with add-ons gets checked, see
 *  ProviderProfileScreen's toggleServiceSelected), so by the time this sheet
 *  opens every choice is already made. `initialAddOnsByService` just carries
 *  that decision in. */
type MultiBookingStep = 'when' | 'pay' | 'confirm';

export interface MultiBookingSheetResult {
  items: {
    service: BookingSheetService;
    selectedAddOns: ChosenAddOn[];
    date: string;
    time: string;
    /** True if this service was pulled into "Schedule Separately" — stays a
     *  standalone singleton booking, not part of the group. */
    isSeparate: boolean;
    /** Present only for a separately-scheduled service whose time the
     *  provider accepts only as a request, and whose confirmation the client
     *  accepted. Never set on a grouped item — see emergencyByKey. */
    emergencyRequest?: EmergencyRequest;
  }[];
  /** Shared by every non-separate item in `items` from this one submission —
   *  undefined if every item ended up separate (nothing to group), or if the
   *  grouped bucket only ever contained a single service (a group of 1 isn't
   *  a group). Consumed by CartContext.addToCart as CartItem.bookingBatchId. */
  groupBatchId?: string | undefined;
  notes: string;
  isDepositOnly: boolean;
  /** Stamped only when the policy checkbox was ticked — mirrors
   *  BookingSheetResult's fields, see MultiBookingSheetProps.bookingPolicies. */
  policySnapshot?: Record<string, unknown>;
}

interface MultiBookingSheetProps {
  isVisible: boolean;
  onClose: () => void;
  services: BookingSheetService[];
  /** Add-ons already chosen per service (keyed by serviceKeyOf) before this
   *  sheet ever opened — picked via the popup shown at selection time.
   *  Seeds the sheet's internal state; omit/empty for "nothing chosen". */
  initialAddOnsByService?: Record<string, SelectedAddOn[]>;
  /** Real provider UUID when known, else display name — for availability lookups. */
  providerIdentifier: string;
  /** Provider's display name — for deposit-policy lookups. */
  providerDisplayName: string;
  /** The provider's live cancellation/booking policy (providers.booking_policies)
   *  — same contract as BookingSheetProps.bookingPolicies. */
  bookingPolicies?: Record<string, unknown> | null;
  adaptiveAccentColor: string;
  /** Sheet's background colour — same contract as BookingSheet: caller
   *  always supplies it, no light/dark fallback of its own. */
  backgroundColor: string;
  onSubmit: (result: MultiBookingSheetResult) => void;
}

type SelectedAddOn = ChosenAddOn;
type ChainStatus = 'idle' | 'loading' | 'found' | 'not-found';

// Same guard as BookingSheet.tsx — dbId is the real services.id UUID for a
// live service, but a defensive check against any non-UUID id slipping
// through avoids feeding a malformed value into UUID-typed lookups.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidOf = (service: BookingSheetService): string | undefined =>
  service.dbId && UUID_RE.test(service.dbId) ? service.dbId : undefined;

const serviceKeyOf = (service: BookingSheetService): string => String(service.dbId ?? service.id);

// RFC4122-shaped v4 UUID (Math.random is fine here — these are correlation
// ids, not security tokens). Same shape as BookingContext.tsx's local
// generateUuid — kept as its own copy rather than a cross-file import for
// one small pure function.
const generateUuid = (): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });

// BackToBackSlot times are 12h display strings ("10:00 AM") — parsed here
// purely to compute the group's overall span (first start to last end) for
// a single "12:00pm - 3:00pm (3hrs)" summary instead of listing every
// service's own start time.
const parse12h = (t: string): number => {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return NaN;
  let h = parseInt(m[1]!, 10);
  const min = parseInt(m[2]!, 10);
  const ap = m[3]!.toUpperCase();
  if (ap === 'PM' && h !== 12) h += 12;
  if (ap === 'AM' && h === 12) h = 0;
  return h * 60 + min;
};

const formatDuration = (totalMin: number): string => {
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs === 0) return tr('clientBooking.duration.minutes', { mins });
  return mins === 0 ? tr('clientBooking.duration.hours', { hrs }) : tr('clientBooking.duration.hoursMinutes', { hrs, mins });
};

const formatShortDate = (dateStr: string): string =>
  new Date(dateStr + 'T12:00:00').toLocaleDateString(localeForLanguage(), {
    weekday: 'short', day: 'numeric', month: 'short',
  });

export const MultiBookingSheet: React.FC<MultiBookingSheetProps> = ({
  isVisible,
  onClose,
  services,
  initialAddOnsByService,
  providerIdentifier,
  providerDisplayName,
  bookingPolicies,
  adaptiveAccentColor,
  backgroundColor,
  onSubmit,
}) => {
  const sheetBackground = backgroundColor;
  const bottomInset = useSystemBottomInset();
  const { t, tp } = useTranslation();
  const tokens = useMemo(
    () => buildThemeTokens(sheetBackground, sheetBackground, adaptiveAccentColor, sheetBackground),
    [sheetBackground, adaptiveAccentColor]
  );
  // See BookingSheet.tsx's identical onAccentColor — a pale accent (e.g. the
  // client dark-mode blue-grey #E5ECF4) makes hardcoded white text on the
  // close/submit buttons unreadable.
  const onAccentColor = useMemo(
    () => (isDarkColor(adaptiveAccentColor) ? '#fff' : '#1B2740'),
    [adaptiveAccentColor]
  );

  const [addOnsByService, setAddOnsByService] = useState<Record<string, SelectedAddOn[]>>({});
  // Each service's real appointment length: its own duration plus the extra
  // time of the add-ons picked for it. Used for every slot lookup below, so
  // chained times leave room for the add-ons.
  const lengthOf = useCallback(
    (service: BookingSheetService) => durationWithAddOns(service.duration, addOnsByService[serviceKeyOf(service)]),
    [addOnsByService],
  );
  // Which service's add-ons are being edited via the popup right now — null
  // when it's closed. Holding the service itself (not just its key) so the
  // popup has a name/add-on list to render without a second lookup.
  const [editingAddOnsService, setEditingAddOnsService] = useState<BookingSheetService | null>(null);
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState<MultiBookingStep>('when');
  const [isDepositOnly, setIsDepositOnly] = useState(false);
  const [depositPolicy, setDepositPolicy] = useState<ProviderDepositPolicy | undefined>(undefined);

  // Services pulled out of the shared-day group to be scheduled on their
  // own — everything starts grouped (empty set) by default. The per-service
  // checkboxes for picking which ones only show while separateSelectMode is
  // on — a single "Schedule Separately" toggle above the list, not a
  // checkbox sitting on every row all the time.
  const [separateServiceKeys, setSeparateServiceKeys] = useState<Set<string>>(new Set());
  const [separateSelectMode, setSeparateSelectMode] = useState(false);

  // Group scheduling — one calendar, one date, chain-fit across every
  // still-grouped service once a date is picked.
  const [groupDate, setGroupDate] = useState('');
  const [groupTime, setGroupTime] = useState('');
  const [groupChainStatus, setGroupChainStatus] = useState<ChainStatus>('idle');
  // Every chain that fits on the picked day, keyed by its start time, so the
  // time the client taps resolves to that chain. Previously this held only the
  // EARLIEST fitting chain and ignored groupTime entirely — so picking 1:00pm
  // still booked (and summarised) the provider's first opening.
  const [groupChains, setGroupChains] = useState<BackToBackSlot[][] | null>(null);

  // Per-separated-service scheduling — own date/time state per service key,
  // auto-resolved to the earliest slot once, same as BookingSheet does for
  // a single service, but editable via that service's own calendar after.
  const [separateDates, setSeparateDates] = useState<Record<string, string>>({});
  const [separateTimes, setSeparateTimes] = useState<Record<string, string>>({});
  // Emergency requests are only possible on the SEPARATE pickers. The group
  // picker resolves times through a back-to-back chain resolver, which knows
  // nothing about per-slot request reasons and returns plain strings — so a
  // grouped service is never offered one, by construction rather than by a
  // flag. `pendingSeparateEmergency` is the slot awaiting an answer (one at a
  // time — the prompt is modal); emergencyByKey holds the accepted answers
  // that travel to the cart.
  const [pendingSeparateEmergency, setPendingSeparateEmergency] =
    useState<{ key: string; serviceName: string; date: string; time: string; reasons: EmergencyReason[] } | null>(null);
  const [separateEmergencyAck, setSeparateEmergencyAck] = useState(false);
  const [emergencyByKey, setEmergencyByKey] = useState<Record<string, EmergencyRequest>>({});
  const [resolvingSeparate, setResolvingSeparate] = useState<Record<string, boolean>>({});
  const separateResolvedRef = useRef<Set<string>>(new Set());

  const depositFetched = useRef(false);
  const termsFetched = useRef(false);
  const [providerTerms, setProviderTerms] = useState<{ title: string; body: string } | null>(null);
  const [showProviderTerms, setShowProviderTerms] = useState(false);
  // Agreement to the provider's OWN terms, gating add-to-cart — same gate as
  // the single-service sheet. Distinct from the cart's checkout checkbox
  // (CERVICED's Terms + cancellation policy), which is what records
  // policy_accepted_at server-side. This sheet is add-only, so it always
  // applies.
  const [agreedToProviderTerms, setAgreedToProviderTerms] = useState(false);
  const [showEmergencyPolicy, setShowEmergencyPolicy] = useState(false);
  // The provider's Emergency Booking Policy — a free-text field on
  // booking_policies (PoliciesScreen), a distinct document from `providerTerms`
  // (the add-to-cart T&Cs form). Read in the "scheduling conflict" prompt.
  // Mirrors BookingSheet. Only reachable while EMERGENCY_BOOKINGS_ENABLED is on.
  const emergencyPolicyText =
    typeof bookingPolicies?.['emergencyBookingPolicy'] === 'string'
      ? (bookingPolicies['emergencyBookingPolicy'] as string).trim()
      : '';
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Reset local state each time the sheet OPENS — keyed on `isVisible` alone.
  // Unlike BookingSheet, `services` is set once by the caller right before
  // opening and never swapped while still visible.
  //
  // `initialAddOnsByService` is deliberately NOT a dependency even though it's
  // read here: it's the caller's own state object, and any change to its
  // identity while this sheet is open (ProviderProfileScreen drops a
  // now-fully-booked service from the selection when its async availability
  // check settles, which rebuilds the map) re-ran this whole reset mid-flow —
  // wiping the client's picked day, time, notes and payment choice and
  // throwing them back to step "when" with no explanation.
  useEffect(() => {
    if (!isVisible) return;
    setAddOnsByService(initialAddOnsByService ?? {});
    setNotes('');
    setStep('when');
    setIsDepositOnly(false);
    setSeparateServiceKeys(new Set());
    setSeparateSelectMode(false);
    setGroupDate('');
    setGroupTime('');
    setGroupChainStatus('idle');
    setGroupChains(null);
    setSeparateDates({});
    setSeparateTimes({});
    setPendingSeparateEmergency(null);
    setSeparateEmergencyAck(false);
    setShowEmergencyPolicy(false);
    setEmergencyByKey({});
    setResolvingSeparate({});
    separateResolvedRef.current = new Set();
    depositFetched.current = false;
    termsFetched.current = false;
    setAgreedToProviderTerms(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible]);

  const toggleSeparate = useCallback((serviceKey: string) => {
    setSeparateServiceKeys(prev => {
      const next = new Set(prev);
      if (next.has(serviceKey)) {
        next.delete(serviceKey);
        // Back in the group — drop its standalone slot so re-separating it
        // later resolves a fresh one rather than reusing a stale pick.
        separateResolvedRef.current.delete(serviceKey);
        setEmergencyByKey(prev2 => {
          const n = { ...prev2 };
          delete n[serviceKey];
          return n;
        });
        setSeparateDates(prev2 => {
          const n = { ...prev2 };
          delete n[serviceKey];
          return n;
        });
        setSeparateTimes(prev2 => {
          const n = { ...prev2 };
          delete n[serviceKey];
          return n;
        });
      } else {
        next.add(serviceKey);
      }
      return next;
    });
    // Group membership just changed — the chain-fit result for the old
    // membership no longer applies; the effect below recomputes it against
    // the same groupDate (if one's already picked).
    setGroupChains(null);
    setGroupChainStatus('idle');
  }, []);

  const groupServices = useMemo(
    () => services.filter(s => !separateServiceKeys.has(serviceKeyOf(s))),
    [services, separateServiceKeys]
  );
  const separateServicesList = useMemo(
    () => services.filter(s => separateServiceKeys.has(serviceKeyOf(s))),
    [services, separateServiceKeys]
  );

  // Chain-fit the grouped services once a date is on the calendar (client
  // picked it — never auto-searched) and whenever group membership changes.
  useEffect(() => {
    if (!groupDate || groupServices.length === 0) {
      setGroupChains(null);
      setGroupChainStatus('idle');
      return;
    }
    let cancelled = false;
    // Clear the previous date's resolved chains synchronously, before the new
    // fetch even starts — otherwise the Booking Summary section below reads
    // the chain unconditionally and briefly shows the OLD date's time
    // against the newly-picked date's label during this loading window.
    setGroupChains(null);
    setGroupChainStatus('loading');
    AvailabilityService.findAllBackToBackSlots(
      providerIdentifier,
      groupServices.map(s => ({ serviceId: s.dbId || String(s.id), duration: lengthOf(s) })),
      groupDate,
    )
      .then(result => {
        if (cancelled) return;
        setGroupChains(result);
        setGroupChainStatus(result && result.length > 0 ? 'found' : 'not-found');
      })
      .catch(error => {
        if (cancelled) return;
        logger.error('Error chain-fitting group schedule:', error);
        setGroupChains(null);
        setGroupChainStatus('not-found');
      });
    return () => {
      cancelled = true;
    };
  }, [groupDate, groupServices, providerIdentifier, lengthOf]);

  // The chain for the time the client actually picked. Falls back to the
  // earliest only when no time is chosen yet, so the summary has something to
  // show — but once they pick, their choice wins.
  const groupSchedule = useMemo(() => {
    if (!groupChains || groupChains.length === 0) return null;
    if (!groupTime) return groupChains[0]!;
    return groupChains.find(chain => chain[0]!.time === groupTime) ?? null;
  }, [groupChains, groupTime]);

  // What counts as a bookable time for this group: a start where the WHOLE
  // chain fits. Feeding this to the calendar makes its day pills and time row
  // agree with the chain-fit lookup above — otherwise it offers times (based
  // on the first service's duration alone) that resolve to no chain at all.
  const groupSlotResolver = useCallback(
    async (date: string): Promise<string[]> => {
      if (groupServices.length === 0) return [];
      try {
        const chains = await AvailabilityService.findAllBackToBackSlots(
          providerIdentifier,
          groupServices.map(s => ({ serviceId: s.dbId || String(s.id), duration: lengthOf(s) })),
          date,
        );
        return chains ? chains.map(chain => chain[0]!.time) : [];
      } catch (error) {
        logger.error('Error resolving group slots:', error);
        return [];
      }
    },
    [groupServices, providerIdentifier, lengthOf]
  );

  // Auto-resolve the earliest slot for each newly-separated service — same
  // convention BookingSheet uses for a single service, just applied per
  // service here. Never re-fires for a service once resolved (tracked in
  // separateResolvedRef, cleared when a service rejoins the group).
  useEffect(() => {
    separateServicesList.forEach(service => {
      const key = serviceKeyOf(service);
      if (separateResolvedRef.current.has(key)) return;
      separateResolvedRef.current.add(key);
      setResolvingSeparate(prev => ({ ...prev, [key]: true }));
      AvailabilityService.resolveNextAvailableSlot(providerIdentifier, lengthOf(service), uuidOf(service))
        .then(slot => {
          if (slot) {
            setSeparateDates(prev => ({ ...prev, [key]: slot.date }));
            setSeparateTimes(prev => ({ ...prev, [key]: slot.time }));
          }
        })
        .catch(error => logger.error('Error auto-resolving separate service slot:', error))
        .finally(() => setResolvingSeparate(prev => ({ ...prev, [key]: false })));
    });
    // lengthOf is read for each newly-separated service's first lookup only:
    // separateResolvedRef stops a second lookup, so a new lengthOf re-runs
    // nothing. A later add-on change is caught by the calendar's own fit check.
  }, [separateServicesList, providerIdentifier, lengthOf]);

  // Fetch this one provider's deposit policy once — shared across every
  // selected service, since they're all the same provider.
  useEffect(() => {
    if (!isVisible || depositFetched.current) return;
    depositFetched.current = true;
    getProviderDepositPoliciesByDisplayNames([providerDisplayName])
      .then(policies => setDepositPolicy(policies[providerDisplayName]))
      .catch(() => {});
  }, [isVisible, providerDisplayName]);

  useEffect(() => {
    if (depositPolicy?.depositOnly) setIsDepositOnly(true);
  }, [depositPolicy]);

  // The provider's own Terms & Conditions — same read-only "read before you
  // book" surface as the single-service sheet. See BookingSheet for why this
  // isn't an agreement step.
  useEffect(() => {
    if (!isVisible || termsFetched.current) return;
    termsFetched.current = true;
    getProviderIdByDisplayName(providerDisplayName)
      .then(id => (id ? getProviderTerms(id) : null))
      .then(setProviderTerms)
      .catch(() => setProviderTerms(null));
  }, [isVisible, providerDisplayName]);

  const servicesTotal = useMemo(() => services.reduce((sum, s) => sum + s.price, 0), [services]);
  const totalAddOnsPrice = useMemo(
    () => Object.values(addOnsByService).flat().reduce((sum, a) => sum + a.price, 0),
    [addOnsByService]
  );
  const subtotal = servicesTotal + totalAddOnsPrice;

  const depositPolicyArg = useMemo((): DepositPolicy | number => {
    if (!depositPolicy) return 20;
    return { type: depositPolicy.depositType, amount: depositPolicy.depositAmount };
  }, [depositPolicy]);

  // Per booking, the way checkout charges it (see depositForBookings).
  const groupDeposit = useMemo(
    () => depositForBookings(
      services.map(s => s.price + (addOnsByService[serviceKeyOf(s)] ?? []).reduce((sum, a) => sum + a.price, 0)),
      depositPolicyArg,
    ),
    [services, addOnsByService, depositPolicyArg],
  );

  const effectivePrice = isDepositOnly ? groupDeposit.deposit : subtotal;

  const groupRangeText = useMemo(() => {
    if (!groupSchedule || groupSchedule.length === 0) return null;
    const first = groupSchedule[0]!;
    const last = groupSchedule[groupSchedule.length - 1]!;
    const startMin = parse12h(first.time);
    const endMin = parse12h(last.endTime);
    if (isNaN(startMin) || isNaN(endMin) || endMin <= startMin) {
      return `${first.time} - ${last.endTime}`;
    }
    return `${first.time} - ${last.endTime} (${formatDuration(endMin - startMin)})`;
  }, [groupSchedule]);

  const groupReady = groupServices.length === 0 || (groupChainStatus === 'found' && !!groupSchedule);
  const separateReady = separateServicesList.every(
    s => !!separateDates[serviceKeyOf(s)] && !!separateTimes[serviceKeyOf(s)]
  );
  const scheduleReady = groupReady && separateReady;
  // Nothing to agree to when the provider hasn't written any terms.
  const providerTermsGateUnmet = !!providerTerms && !agreedToProviderTerms;
  const submitReady = scheduleReady && !providerTermsGateUnmet;

  // ── Guided flow ────────────────────────────────────────────────────────
  // Same three steps as the single-service BookingSheet, deliberately — the
  // two sheets are the same task with a different number of services, so
  // they shouldn't feel like different parts of the app. Scheduling stays
  // one step regardless of how many services or whether they're scheduled
  // together or separately, so the step count never varies with cart size.
  const stepOrder = useMemo<MultiBookingStep[]>(() => ['when', 'pay', 'confirm'], []);

  const stepBlocker = useMemo((): string | null => {
    // Checked on "when" (where it's fixable) AND "confirm" (where it's
    // committed), since a schedule can be invalidated after moving past it.
    if (step === 'when' || step === 'confirm') {
      if (!scheduleReady) return t('clientBooking.multi.chooseDateEach');
    }
    // Fixable right here on "confirm", so unlike scheduling this one disables
    // the button rather than routing back to an earlier step.
    if (step === 'confirm' && providerTermsGateUnmet) return t('clientBooking.sheet.agreeToTerms');
    return null;
  }, [step, scheduleReady, providerTermsGateUnmet, t]);

  // A scheduling blocker on confirm keeps the button tappable and routes back
  // to "when" — what needs fixing lives on an earlier step, so disabling it
  // here would be a dead end. Terms is fixable in place, so it stays disabled.
  const schedulingFixableElsewhere = step === 'confirm' && !scheduleReady;

  const goToStep = useCallback((next: MultiBookingStep) => {
    Haptics.selectionAsync().catch(() => {});
    setStep(next);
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

  const handleSubmit = useCallback(() => {
    if (!submitReady) return;
    // One batch id per submission, only when the grouped bucket actually has
    // more than one service — a "group" of 1 is just a standalone booking.
    const groupBatchId = groupServices.length > 1 ? generateUuid() : undefined;
    const items = services.map(service => {
      const key = serviceKeyOf(service);
      const selectedAddOns = addOnsByService[key] ?? [];
      const isSeparate = separateServiceKeys.has(key);
      if (isSeparate) {
        const emergencyRequest = emergencyByKey[key];
        return {
          service, selectedAddOns,
          date: separateDates[key] ?? '', time: separateTimes[key] ?? '', isSeparate,
          ...(emergencyRequest ? { emergencyRequest } : {}),
        };
      }
      const idx = groupServices.findIndex(s => serviceKeyOf(s) === key);
      return { service, selectedAddOns, date: groupDate, time: groupSchedule?.[idx]?.time ?? '', isSeparate };
    });
    onSubmit({
      items,
      groupBatchId,
      notes: notes.trim(),
      isDepositOnly,
      // The policy in force at booking time, recorded as fact — not as
      // consent. Agreement itself is captured once, by the cart's own
      // bundled Terms + cancellation-policy checkbox at checkout, which is
      // what hold_cart_booking_slots() records policy_accepted_at from.
      //
      // Carries the provider's own written T&Cs too, when the client ticked
      // the agree box — same reason as BookingSheet: that tick used to gate
      // Add to Cart and then be discarded, leaving the agreed version
      // unrecoverable once the provider edited their terms.
      ...(() => {
        const snapshot = buildPolicySnapshot(
          bookingPolicies,
          agreedToProviderTerms ? providerTerms : null,
        );
        return snapshot ? { policySnapshot: snapshot } : {};
      })(),
    });
    onClose();
  }, [
    submitReady, services, addOnsByService, separateServiceKeys, separateDates, separateTimes,
    emergencyByKey, groupServices, groupDate, groupSchedule, notes, isDepositOnly, bookingPolicies,
    agreedToProviderTerms, providerTerms, onSubmit, onClose,
  ]);

  // Same three-step handling as BookingSheet, keyed per service: the time is
  // set straight away so the picker collapses, the confirmation decides
  // whether it survives, and changing the day clears whatever was accepted
  // for the old one.
  const handleSeparateTime = useCallback((
    key: string,
    serviceName: string,
    time: string,
    reasons?: EmergencyReason[],
  ) => {
    setSeparateTimes(prev => ({ ...prev, [key]: time }));
    if (reasons && reasons.length > 0) {
      setSeparateEmergencyAck(false);
      setPendingSeparateEmergency({ key, serviceName, date: separateDates[key] ?? '', time, reasons });
    } else {
      setPendingSeparateEmergency(null);
      setEmergencyByKey(prev => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }, [separateDates]);

  const handleSeparateDate = useCallback((key: string, date: string) => {
    setSeparateDates(prev => ({ ...prev, [key]: date }));
    setPendingSeparateEmergency(null);
    setSeparateEmergencyAck(false);
    setEmergencyByKey(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const confirmSeparateEmergency = useCallback(() => {
    if (!pendingSeparateEmergency) return;
    const { key, reasons } = pendingSeparateEmergency;
    setEmergencyByKey(prev => ({ ...prev, [key]: { reasons, acknowledgedAt: new Date().toISOString() } }));
    setPendingSeparateEmergency(null);
  }, [pendingSeparateEmergency]);

  const cancelSeparateEmergency = useCallback(() => {
    if (!pendingSeparateEmergency) return;
    const { key } = pendingSeparateEmergency;
    setSeparateTimes(prev => ({ ...prev, [key]: '' }));
    setSeparateEmergencyAck(false);
    setPendingSeparateEmergency(null);
  }, [pendingSeparateEmergency]);

  if (services.length === 0) return null;

  const showFullPaymentOption = !depositPolicy?.depositOnly;

  return (
    <Modal visible={isVisible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent={true} onRequestClose={onClose}>
      <KeyboardDismissView style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: sheetBackground, paddingBottom: bottomInset + 16 }]}>
          <SafeAreaView style={styles.container}>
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
                  {tp('clientBooking.multi.title', services.length)}
                </Text>
                <Text style={[styles.headerSubtitle, { color: tokens.sub }]}>
                  {t('clientBooking.multi.subtitleTotal', { amount: `£${servicesTotal.toFixed(2)}` })}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: adaptiveAccentColor }]}
                onPress={onClose}
                activeOpacity={0.8}
              >
                <Text style={[styles.closeButtonText, { color: onAccentColor }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <StepProgress
              current={step}
              accentColor={adaptiveAccentColor}
              subColor={tokens.sub}
              borderColor={tokens.border}
            />

            <ScrollView ref={scrollRef} style={styles.body} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>

              {step === 'when' && (
              <>
              <Text style={[styles.stepQuestion, { color: tokens.text }]}>{t('clientBooking.sheet.question.when')}</Text>

              <View style={styles.section}>
                <View style={styles.summaryHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: tokens.text, marginBottom: 0 }]}>{t('clientBooking.multi.services')}</Text>
                  {services.length > 1 && (
                    <TouchableOpacity
                      onPress={() => {
                        if (separateSelectMode) {
                          // Exiting select mode discards any in-progress
                          // separations rather than keeping whatever was
                          // checked — everyone reverts to one group booking
                          // unless the client re-enters and confirms again.
                          setSeparateServiceKeys(new Set());
                          setGroupChains(null);
                          setGroupChainStatus('idle');
                        }
                        setSeparateSelectMode(v => !v);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      activeOpacity={0.8}
                      style={[styles.separateToggleButton, { borderColor: adaptiveAccentColor }]}
                    >
                      <Ionicons name="calendar-outline" size={14} color={adaptiveAccentColor} />
                      <Text style={[styles.separateToggleText, { color: adaptiveAccentColor }]}>
                        {separateSelectMode ? t('common.select') : t('clientBooking.multi.scheduleSeparately')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                {services.map(service => {
                  const serviceKey = serviceKeyOf(service);
                  const selected = addOnsByService[serviceKey] ?? [];
                  const isSeparate = separateServiceKeys.has(serviceKey);
                  return (
                    <View key={serviceKey} style={styles.serviceBlock}>
                      <View style={styles.serviceRow}>
                        {separateSelectMode && (
                          <TouchableOpacity
                            onPress={() => toggleSeparate(serviceKey)}
                            activeOpacity={0.7}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            style={[
                              styles.separateCheckbox,
                              { borderColor: tokens.border, marginRight: 10 },
                              isSeparate && { backgroundColor: adaptiveAccentColor, borderColor: adaptiveAccentColor },
                            ]}
                          >
                            {isSeparate && <Text style={[styles.addOnCheckmark, { color: onAccentColor }]}>✓</Text>}
                          </TouchableOpacity>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.serviceName, { color: tokens.text }]}>{service.name}</Text>
                          <Text style={[styles.serviceMeta, { color: tokens.sub }]}>
                            {lengthOf(service)}{isSeparate ? ` • ${tr('clientBooking.multi.separately')}` : ''}
                          </Text>
                        </View>
                        <Text style={[styles.servicePrice, { color: adaptiveAccentColor }]}>£{service.price}</Text>
                      </View>

                      {/* Add-ons were first decided via the popup at
                          selection time, before this sheet opened — this
                          reopens the same popup to change that pick without
                          backing out of the sheet. */}
                      {(service.addOns?.length ?? 0) > 0 && (
                        <>
                          {selected.length > 0 && (
                            <View style={styles.addOnsWrap}>
                              {selected.map(a => (
                                <View key={a.id} style={styles.addOnSummaryRow}>
                                  <Text style={[styles.addOnSummaryName, { color: tokens.sub }]} numberOfLines={1}>
                                    + {a.name}
                                  </Text>
                                  <Text style={[styles.addOnSummaryPrice, { color: tokens.sub }]}>+£{a.price}</Text>
                                </View>
                              ))}
                            </View>
                          )}
                          <TouchableOpacity
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              setEditingAddOnsService(service);
                            }}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            style={styles.editAddOnsLink}
                          >
                            <Text style={[styles.changeLink, { color: adaptiveAccentColor }]}>
                              {selected.length > 0 ? t('clientBooking.multi.editAddOns') : t('clientBooking.multi.addExtras')}
                            </Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  );
                })}
              </View>

              {groupServices.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: tokens.text }]}>
                    {groupServices.length === services.length
                      ? t('clientBooking.sheet.dateTime')
                      : tp('clientBooking.multi.dateTimeTogether', groupServices.length)}
                  </Text>
                  {/* Chain-aware: the times offered are starts where EVERY
                      grouped service still fits back-to-back, not where the
                      first one alone fits. */}
                  <ModernBeautyCalendar
                    selectedDate={groupDate}
                    onDateSelect={setGroupDate}
                    onTimeSelect={setGroupTime}
                    selectedTime={groupTime}
                    providerName={providerIdentifier}
                    slotResolver={groupSlotResolver}
                    accentColor={adaptiveAccentColor}
                    textColor={tokens.text}
                    subColor={tokens.sub}
                    surfaceColor={tokens.surface}
                  />
                  {groupChainStatus === 'loading' && (
                    <View style={styles.resolvingRow}>
                      <ActivityIndicator size="small" color={adaptiveAccentColor} />
                      <Text style={[styles.resolvingText, { color: tokens.sub }]}>
                        {t('clientBooking.multi.checkingAll', { count: groupServices.length })}
                      </Text>
                    </View>
                  )}
                  {groupChainStatus === 'found' && groupRangeText && (
                    <Text style={[styles.groupRangeText, { color: tokens.text }]}>{groupRangeText}</Text>
                  )}
                  {groupChainStatus === 'not-found' && (
                    <Text style={[styles.notFoundText, { color: tokens.sub }]}>
                      {t('clientBooking.multi.noRoom', { count: groupServices.length })}
                    </Text>
                  )}
                </View>
              )}

              {separateServicesList.map(service => {
                const key = serviceKeyOf(service);
                return (
                  <View style={styles.section} key={key}>
                    <Text style={[styles.sectionTitle, { color: tokens.text }]}>{t('clientBooking.sheet.dateTimeFor', { service: service.name })}</Text>
                    {resolvingSeparate[key] && (
                      <View style={styles.resolvingRow}>
                        <ActivityIndicator size="small" color={adaptiveAccentColor} />
                        <Text style={[styles.resolvingText, { color: tokens.sub }]}>{t('clientBooking.multi.findingEarliest')}</Text>
                      </View>
                    )}
                    <ModernBeautyCalendar
                      selectedDate={separateDates[key] ?? ''}
                      onDateSelect={d => handleSeparateDate(key, d)}
                      onTimeSelect={(time, reasons) => handleSeparateTime(key, service.name, time, reasons)}
                      selectedTime={separateTimes[key] ?? ''}
                      allowRequests={EMERGENCY_BOOKINGS_ENABLED}
                      providerLabel={providerDisplayName}
                      providerName={providerIdentifier}
                      serviceDuration={lengthOf(service)}
                      accentColor={adaptiveAccentColor}
                      textColor={tokens.text}
                      subColor={tokens.sub}
                      surfaceColor={tokens.surface}
                      {...(uuidOf(service) ? { serviceId: uuidOf(service) } : {})}
                    />
                  </View>
                );
              })}

              </>
              )}

              {step === 'pay' && (
              <>
              <Text style={[styles.stepQuestion, { color: tokens.text }]}>{t('clientBooking.sheet.question.pay')}</Text>

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: tokens.text }]}>{t('clientBooking.multi.notes')}</Text>
                <TextInput
                  style={[styles.notesInput, { borderColor: tokens.border, color: tokens.text, backgroundColor: tokens.surface }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder={t('clientBooking.sheet.notes.placeholder')}
                  placeholderTextColor={tokens.sub}
                  multiline
                  numberOfLines={4}
                  maxLength={500}
                />
                <Text style={[styles.characterCount, { color: tokens.sub }]}>{t('clientBooking.sheet.notes.count', { count: notes.length, max: 500 })}</Text>
              </View>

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
                    {t('clientBooking.sheet.remainingPayAtAppointment', { amount: `£${groupDeposit.remaining.toFixed(2)}` })}
                  </Text>
                )}
                {/* The provider's own "Note to clients" from Payments, in their words. */}
                {!!depositPolicy?.depositNote && (
                  <Text style={[styles.depositNoteText, { color: tokens.sub }]}>{depositPolicy.depositNote}</Text>
                )}
              </View>
              </>
              )}

              {step === 'confirm' && (
              <>
              <Text style={[styles.stepQuestion, { color: tokens.text }]}>{t('clientBooking.sheet.question.confirm')}</Text>

              <View style={styles.section}>
                <View style={styles.summaryHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: tokens.text, marginBottom: 0 }]}>{t('clientBooking.sheet.summary')}</Text>
                  {/* The confirm step is where a mistake gets noticed, so it
                      offers a way back to the step that owns it. */}
                  <TouchableOpacity onPress={() => goToStep('when')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={[styles.changeLink, { color: adaptiveAccentColor }]}>{t('clientBooking.sheet.changeTime')}</Text>
                  </TouchableOpacity>
                </View>

                {/* Every back-to-back service lives inside ONE bordered box,
                    headed by a single link badge — the box is the thing that
                    says "these are one appointment", so nothing in the group
                    renders outside it and no service carries its own icon.
                    Shared date/time sits in the header rather than repeating
                    on every row; per-service start times are already listed
                    above in "Date & Time". A lone group of one isn't a group,
                    so it renders as a plain row with no box at all. */}
                {groupServices.length > 1 && (
                  <View
                    style={[
                      styles.summaryGroupBlock,
                      styles.summaryGroupBlockBanded,
                      {
                        borderColor: withAlpha(adaptiveAccentColor, 0.55),
                        backgroundColor: withAlpha(adaptiveAccentColor, 0.10),
                      },
                    ]}
                  >
                    <View style={styles.summaryGroupHeaderRow}>
                      <View style={[styles.summaryGroupBadge, { backgroundColor: adaptiveAccentColor }]}>
                        <Ionicons name="link" size={12} color={onAccentColor} />
                        <Text style={[styles.summaryGroupBadgeText, { color: onAccentColor }]}>
                          {t('clientBooking.multi.groupBadge', { count: groupServices.length }).toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.summaryGroupSubtitle, { color: tokens.text }]}>
                      {t('clientBooking.multi.backToBack', { count: groupServices.length })}
                    </Text>
                    <Text style={[styles.summaryItemDateTime, { color: tokens.sub }]}>
                      {groupDate && groupRangeText
                        ? `${formatShortDate(groupDate)} · ${groupRangeText}`
                        : t('clientBooking.sheet.notScheduled')}
                    </Text>

                    <View style={[styles.summaryGroupRule, { backgroundColor: withAlpha(adaptiveAccentColor, 0.35) }]} />

                    {groupServices.map(service => {
                      const key = serviceKeyOf(service);
                      const addOnsForService = addOnsByService[key] ?? [];
                      const addOnsTotal = addOnsForService.reduce((s, a) => s + a.price, 0);
                      return (
                        <View key={key}>
                          <View style={styles.summaryItemRow}>
                            <Text style={[styles.summaryItemName, { color: tokens.text, flex: 1 }]}>{service.name}</Text>
                            <Text style={[styles.summaryItemPrice, { color: adaptiveAccentColor }]}>£{service.price.toFixed(2)}</Text>
                          </View>
                          {/* One compact labelled line, same as the cart card
                              and the separately-scheduled block below. */}
                          {addOnsTotal > 0 && (
                            <Text style={[styles.summaryAddOnLine, { color: tokens.text }]} numberOfLines={2}>
                              {tp('clientBooking.multi.addOnsLine', addOnsForService.length, { total: `£${addOnsTotal.toFixed(2)}`, names: addOnsForService.map(a => a.name).join(', ') })}
                            </Text>
                          )}
                        </View>
                      );
                    })}

                    {/* The group's own total, so the box balances on its own
                        rather than only contributing to the grand total. */}
                    <View style={[styles.summaryGroupRule, { backgroundColor: withAlpha(adaptiveAccentColor, 0.35) }]} />
                    <View style={styles.summaryItemRow}>
                      <Text style={[styles.summaryGroupTotalLabel, { color: tokens.sub }]}>{t('clientBooking.multi.groupTotal')}</Text>
                      <Text style={[styles.summaryGroupTotalValue, { color: tokens.text }]}>
                        £{groupServices
                          .reduce((sum, s) => {
                            const k = serviceKeyOf(s);
                            return sum + s.price + (addOnsByService[k] ?? []).reduce((a, x) => a + x.price, 0);
                          }, 0)
                          .toFixed(2)}
                      </Text>
                    </View>
                  </View>
                )}

                {/* A single grouped service is just a normal booking — plain
                    row, its own date/time, no group framing. */}
                {groupServices.length === 1 && groupServices.map(service => {
                  const key = serviceKeyOf(service);
                  const addOnsForService = addOnsByService[key] ?? [];
                  const addOnsTotal = addOnsForService.reduce((s, a) => s + a.price, 0);
                  const soloDateTimeText =
                    groupDate && groupChainStatus === 'found' && groupSchedule?.[0]?.time
                      ? t('clientBooking.sheet.dateAtTime', { date: formatShortDate(groupDate), time: groupSchedule[0].time })
                      : t('clientBooking.sheet.notScheduled');
                  return (
                    <View key={key}>
                      <View style={styles.summaryItemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.summaryItemName, { color: tokens.text }]}>{service.name}</Text>
                          <Text style={[styles.summaryItemDateTime, { color: tokens.sub }]}>{soloDateTimeText}</Text>
                        </View>
                        <Text style={[styles.summaryItemPrice, { color: adaptiveAccentColor }]}>£{service.price.toFixed(2)}</Text>
                      </View>
                      {addOnsTotal > 0 && (
                        <Text style={[styles.summaryAddOnLine, { color: tokens.text }]} numberOfLines={2}>
                          {tp('clientBooking.multi.addOnsLine', addOnsForService.length, { total: `£${addOnsTotal.toFixed(2)}`, names: addOnsForService.map(a => a.name).join(', ') })}
                        </Text>
                      )}
                    </View>
                  );
                })}

                {/* Separately-scheduled services keep their own individual
                    date/time — each was deliberately pulled out of the
                    shared day, so the summary reflects that per-item. */}
                {separateServicesList.length > 0 && groupServices.length > 0 && (
                  <Text style={[styles.summarySeparateHeaderText, { color: tokens.sub }]}>
                    {t('clientBooking.multi.scheduledSeparately')}
                  </Text>
                )}
                {separateServicesList.map(service => {
                  const key = serviceKeyOf(service);
                  const d = separateDates[key];
                  const time = separateTimes[key];
                  const dateTimeText = d && time ? t('clientBooking.sheet.dateAtTime', { date: formatShortDate(d), time }) : t('clientBooking.sheet.notScheduled');
                  const addOnsForService = addOnsByService[key] ?? [];
                  const addOnsTotal = addOnsForService.reduce((s, a) => s + a.price, 0);
                  return (
                    <View key={key}>
                      <View style={styles.summaryItemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.summaryItemName, { color: tokens.text }]}>{service.name}</Text>
                          <Text style={[styles.summaryItemDateTime, { color: tokens.sub }]}>{dateTimeText}</Text>
                        </View>
                        <Text style={[styles.summaryItemPrice, { color: adaptiveAccentColor }]}>£{service.price.toFixed(2)}</Text>
                      </View>
                      {addOnsTotal > 0 && (
                        <Text style={[styles.summaryAddOnLine, { color: tokens.text }]} numberOfLines={2}>
                          {tp('clientBooking.multi.addOnsLine', addOnsForService.length, { total: `£${addOnsTotal.toFixed(2)}`, names: addOnsForService.map(a => a.name).join(', ') })}
                        </Text>
                      )}
                    </View>
                  );
                })}
                {/* The amount charged now is NOT repeated here — the footer
                    owns that number, so there's exactly one "what am I
                    paying" figure in the sheet. */}
              </View>

              {/* Shown whether or not there's a structured booking policy — a
                  provider can have written terms without filling one in. The
                  tick is what gates Add to Cart; it records agreement for this
                  sheet only (the cart's checkout checkbox is still what
                  records policy_accepted_at). See FUTURE_LOGIC.md for sending these as a
                  signable form. */}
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
                </View>
              )}
              </>
              )}
            </ScrollView>

            <View style={[styles.footer, { borderTopColor: tokens.border, backgroundColor: sheetBackground }]}>
              {/* Deliberately NOT on the "when" step — same rule as
                  BookingSheet. Picking a time is a question about the diary,
                  and "Deposit due now" under it reads as though choosing a
                  time is what charges them. From "pay" onward, which is the
                  step that actually asks how they want to pay, so the number
                  still never arrives as a surprise at the end. On a deposit
                  booking this is the deposit, not the service total, so it
                  isn't called "Total". */}
              {step !== 'when' && (
                <View style={styles.totalRow}>
                  <Text style={[styles.totalLabel, { color: tokens.text }]}>
                    {isDepositOnly ? t('clientBooking.sheet.depositDueNow') : t('clientBooking.sheet.total')}
                  </Text>
                  <Text style={[styles.totalPrice, { color: adaptiveAccentColor }]}>£{effectivePrice.toFixed(2)}</Text>
                </View>
              )}
              <TouchableOpacity
                style={[styles.submitButton, { backgroundColor: adaptiveAccentColor }, !!stepBlocker && styles.submitButtonDisabled]}
                onPress={
                  schedulingFixableElsewhere
                    ? () => goToStep('when')
                    : step === 'confirm'
                    ? handleSubmit
                    : handleNext
                }
                activeOpacity={0.8}
                disabled={!!stepBlocker && !schedulingFixableElsewhere}
              >
                <Text style={[styles.submitButtonText, { color: onAccentColor }]}>
                  {schedulingFixableElsewhere
                    ? t('clientBooking.multi.chooseDateEach')
                    : stepBlocker
                    ? stepBlocker
                    : step === 'confirm'
                    ? tp('clientBooking.multi.bookAll', services.length)
                    : t('common.continue')}
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>

          {/* Internal overlay, not a second <Modal> — this sheet is already
              a Modal, and React Native doesn't reliably support stacking one
              Modal on top of another (see AddOnPickerModal's file header). */}
          {!!editingAddOnsService && (
            <AddOnPickerModal
              visible
              asOverlay
              serviceName={editingAddOnsService.name}
              addOns={editingAddOnsService.addOns ?? []}
              initialSelected={addOnsByService[serviceKeyOf(editingAddOnsService)] ?? []}
              accentColor={adaptiveAccentColor}
              tokens={{ text: tokens.text, sub: tokens.sub, border: tokens.border, surface: tokens.surface, bg: sheetBackground }}
              onDone={selected => {
                const key = serviceKeyOf(editingAddOnsService);
                setAddOnsByService(prev => {
                  if (selected.length > 0) return { ...prev, [key]: selected };
                  if (!(key in prev)) return prev;
                  const next = { ...prev };
                  delete next[key];
                  return next;
                });
                setEditingAddOnsService(null);
              }}
            />
          )}
        </View>
      </KeyboardDismissView>

      {/* One at a time by construction: the prompt is modal, so a second
          service's picker can't be tapped while it's up. */}
      {pendingSeparateEmergency && (
        <EmergencyBookingPrompt
          visible
          providerName={providerDisplayName}
          date={pendingSeparateEmergency.date}
          time={pendingSeparateEmergency.time}
          reasons={pendingSeparateEmergency.reasons}
          hasPolicy={!!emergencyPolicyText}
          onReadPolicy={() => setShowEmergencyPolicy(true)}
          acknowledged={separateEmergencyAck}
          onToggleAcknowledged={() => setSeparateEmergencyAck(prev => !prev)}
          onConfirm={confirmSeparateEmergency}
          onCancel={cancelSeparateEmergency}
          accentColor={adaptiveAccentColor}
          backgroundColor={sheetBackground}
          textColor={tokens.text}
          subColor={tokens.sub}
        />
      )}

      {/* Nested inside the sheet's own Modal so it lands on top of it rather
          than replacing it — the client is mid-booking and goes straight back
          to where they were. Mirrors BookingSheet's. */}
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

      {/* The provider's Emergency Booking Policy — separate from their Terms &
          Conditions above. Opened from the "scheduling conflict" prompt.
          Mirrors BookingSheet's. */}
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
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { ...readableSheet, flex: 1, marginTop: 100, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 18 },
  headerSubtitle: { fontSize: 13, marginTop: 4 },
  closeButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  closeButtonText: { fontSize: 15, fontWeight: '700' },
  body: { flex: 1 },
  bodyContent: { padding: 20, paddingBottom: 40 },
  section: { marginBottom: 26 },
  sectionTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 15, marginBottom: 12 },
  serviceBlock: { marginBottom: 16 },
  serviceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  serviceName: { fontSize: 15, fontWeight: '700' },
  serviceMeta: { fontSize: 12, marginTop: 2 },
  servicePrice: { fontSize: 15, fontWeight: '700' },
  separateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  separateCheckbox: { width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  separateLabel: { fontSize: 12, fontWeight: '600' },
  addOnsWrap: { marginTop: 16 },
  summaryHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addOnsSummaryLabel: { fontSize: 13 },
  // Matches the cart's "Schedule all together" button (dashed outline, icon +
  // label in a row) so the two grouping affordances read as the same control
  // in both places. Behaviour is unchanged — this is styling only.
  separateToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  separateToggleText: { fontSize: 11, fontWeight: '700' },
  addOnCheckbox: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  addOnCheckmark: { fontSize: 12, fontWeight: '700' },
  providerTermsBlock: { marginTop: 4 },
  providerTermsLinkRow: { paddingVertical: 10 },
  providerTermsLink: { fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
  providerTermsAgreeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  providerTermsAgreeText: { flex: 1, fontSize: 13, lineHeight: 19 },
  termsOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  termsSheet: { ...readableSheet, height: '85%', borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  termsHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  termsTitle: { flex: 1, fontSize: 17, fontWeight: '700', marginRight: 12 },
  termsClose: { fontSize: 18, fontWeight: '600' },
  termsBody: { paddingHorizontal: 20, paddingVertical: 18, paddingBottom: 40 },
  termsBodyText: { fontSize: 14, lineHeight: 21 },
  termsFootnote: { fontSize: 12, lineHeight: 18, marginTop: 22, fontStyle: 'italic' },
  resolvingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  resolvingText: { fontSize: 13 },
  groupRangeText: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  scheduleRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  scheduleRowService: { fontSize: 14, flex: 1, marginRight: 10 },
  scheduleRowTime: { fontSize: 13, fontWeight: '600' },
  notFoundText: { fontSize: 13, lineHeight: 18, marginTop: 10 },
  changeLink:     { fontSize: 13, fontWeight: '700' },
  editAddOnsLink: { marginTop: 8 },
  addOnSummaryRow:   { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  addOnSummaryName:  { fontSize: 13, flex: 1, marginRight: 10 },
  addOnSummaryPrice: { fontSize: 13 },

  backButton:     { width: 28, alignItems: 'flex-start', justifyContent: 'center', marginRight: 4 },
  backButtonText: { fontSize: 28, fontWeight: '300', lineHeight: 28 },
  // The one question each step asks — matches BookingSheet's own stepQuestion.
  stepQuestion:   { fontFamily: 'BakbakOne-Regular', fontSize: 20, letterSpacing: -0.3, marginBottom: 22 },

  notesInput: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, fontSize: 14, minHeight: 90, textAlignVertical: 'top' },
  characterCount: { fontSize: 11, textAlign: 'right', marginTop: 6 },
  paymentButtons: { flexDirection: 'row', gap: 10 },
  paymentOptionButton: { flex: 1, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', paddingVertical: 12, alignItems: 'center' },
  paymentOptionText: { fontSize: 13, fontWeight: '600' },
  depositOnlyNotice: { fontSize: 13, lineHeight: 18 },
  depositRemainingText: { fontSize: 12, marginTop: 4 },
  depositNoteText: { fontSize: 13, lineHeight: 18, marginTop: 8 },
  summaryGroupBlock: { marginBottom: 4 },
  summaryGroupBlockBanded: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
  summaryGroupHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  summaryGroupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  summaryGroupBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  summaryGroupSubtitle: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  summaryGroupRule: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
  summaryGroupTotalLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
  summaryGroupTotalValue: { fontSize: 14, fontWeight: '800' },
  summarySeparateHeaderText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2, marginTop: 2, marginBottom: 4 },
  summaryAddOnLine: { fontSize: 12, fontWeight: '700', paddingLeft: 12, marginTop: -2, marginBottom: 4 },
  summaryItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  summaryItemName: { fontSize: 14, fontWeight: '600' },
  summaryItemDateTime: { fontSize: 12, marginTop: 2 },
  summaryItemPrice: { fontSize: 14, fontWeight: '700' },
  summaryDivider: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, padding: 20 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  totalLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 16 },
  totalPrice: { fontFamily: 'BakbakOne-Regular', fontSize: 20, fontWeight: 'bold' },
  submitButton: { borderRadius: 20, paddingVertical: 15, alignItems: 'center' },
  submitButtonDisabled: { opacity: 0.5 },
  submitButtonText: { fontFamily: 'BakbakOne-Regular', fontSize: 15, fontWeight: 'bold' },
});
