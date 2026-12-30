import React, { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Line, Path } from 'react-native-svg';
import { tr, trp } from '../../../i18n';
import type { AppTheme } from '../../../constants/theme';
import { contrastRatio, withAlpha } from '../../../constants/providerThemes';
import { readableSheet } from '../../../constants/readableWidth';
import { FocusAwareStatusBar } from '../../../components/FocusAwareStatusBar';
import { ListingInitialBadge } from '../../../components/ListingInitialBadge';
import { ListingLogo } from '../../../components/ListingLogo';
import type { DirectoryListingDetail, ListingMenu, ListingMenuService } from '../../../services/directoryListingService';
import {
  listingCategoryLabel,
  listingNotice,
  listingServiceKind,
  listingSpecialities,
} from '../directoryListings';
import {
  listingAboutText,
  listingHours,
  listingMenuSections,
  listingPlaceLine,
  listingServiceDuration,
  listingServicePrice,
} from './listingPage';
import { ListingDetail, OpeningHours, PriceNote, PricesOnTheirPage } from './ListingMenuParts';

// ── The listing page: Ticket (picked 2026-12-22) ────────────────────────────
// The listing is a ticket: their name, what they do and where on the ticket,
// a perforated tear line, and a stub holding "Book on their page". The menu
// is printed like a receipt, dotted lines running to the prices, with a torn
// bottom edge. Then "When slots open" and "Where" tiles, their hours, their
// words, and the nudge in a soft card. The page follows the viewer's own
// colours. Every listing's page uses this design (owner, 2026-12-22).

const BAKBAK = 'BakbakOne-Regular';
const JURA = 'Jura-VariableFont_wght';
/** Radius of the half-circle notches either side of the tear line. */
const NOTCH = 11;
/** Width and depth of one tooth on the receipt's torn edge. */
const TOOTH_W = 12;
const TOOTH_H = 6;
/** Descriptions longer than this fold behind "Read more". */
const DESCRIPTION_FOLD = 70;

interface Props {
  provider: DirectoryListingDetail;
  P: AppTheme;
  isDarkMode: boolean;
  topInset: number;
  bottomPadding: number;
  hasLink: boolean;
  /** Whether `actions` draws anything (a page link or an Instagram). */
  hasActions: boolean;
  actions: React.ReactNode;
  nudgePending: boolean;
  nudgeSent: boolean;
  onNudge: () => void;
}

export function TicketDesign({
  provider, P, isDarkMode, topInset, bottomPadding, hasLink, hasActions, actions, nudgePending, nudgeSent, onNudge,
}: Props) {
  const menu = provider.menu;
  const sections = useMemo(() => (menu ? listingMenuSections(menu.services) : []), [menu]);
  const specialities = useMemo(() => listingSpecialities(provider.customServiceType), [provider.customServiceType]);
  const about = listingAboutText(menu?.about, provider.aboutText);
  const kind = listingServiceKind(provider.customServiceType, provider.serviceCategory);
  const category = listingCategoryLabel(provider.serviceCategory);
  const place = listingPlaceLine(provider.locationText, provider.postcodeDistrict);
  const slots = provider.slotRelease?.trim() || null;
  const hours = useMemo(
    () => listingHours(menu?.openingHours ?? [], provider.hoursInTheirWords),
    [menu, provider.hoursInTheirWords],
  );
  const hasHours = hours.rows.length > 0 || hours.ownWords.length > 0;
  const serviceTotal = menu?.services.length ?? 0;
  const longName = provider.displayName.length > 20;

  // The soft fill for the category pill and the nudge card: the client hat's
  // blue-grey in light mode, where black reads on it; otherwise a tint of the
  // accent, which any palette's own text reads on.
  const mist = contrastRatio(P.secondary, P.text) >= 7 ? P.secondary : withAlpha(P.accent, 0.12);

  return (
    <>
      {/* No band behind the status bar on this design. */}
      <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: topInset + 52, paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        <View style={readableSheet}>
          {/* The ticket */}
          <View
            style={[
              styles.ticket,
              { shadowColor: isDarkMode ? '#000000' : '#3F1E36', shadowOpacity: isDarkMode ? 0.4 : 0.08 },
            ]}
          >
            {/* The ticket has no fill of its own: the body, the tear line and
                the stub each paint the card colour, so the notches are real
                holes the page and the shadow show through, not discs of the
                page colour laid over the card's edge. */}
            <View style={[styles.ticketBody, !hasActions && styles.ticketBodyAlone, { backgroundColor: P.card }]}>
              <View style={styles.ticketTop}>
                <Text style={[styles.kicker, { color: P.sub, flexShrink: 1 }]}>{tr('discover.notOnCerviced').toUpperCase()}</Text>
                {category ? (
                  <View style={[styles.pill, { backgroundColor: mist }]}>
                    <Text style={[styles.pillText, { color: P.text }]} numberOfLines={1}>{category.toUpperCase()}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.nameRow}>
                {provider.logoUrl ? (
                  <ListingLogo uri={provider.logoUrl} name={provider.displayName} fill style={styles.logo} />
                ) : (
                  <ListingInitialBadge name={provider.displayName} dark={isDarkMode} fontSize={26} style={styles.logo} />
                )}
                <Text
                  style={[styles.name, { color: P.text, fontSize: longName ? 23 : 28, lineHeight: longName ? 27 : 32 }]}
                  numberOfLines={3}
                >
                  {provider.displayName}
                </Text>
              </View>
              {kind ? <Text style={[styles.kind, { color: P.text }]}>{kind}</Text> : null}
              {place ? (
                <View style={styles.placeRow}>
                  <Ionicons name="location-outline" size={14} color={P.sub} />
                  <Text style={[styles.place, { color: P.sub }]}>{place}</Text>
                </View>
              ) : null}
            </View>

            {hasActions ? (
              <>
                <TearLine P={P} />
                <View style={styles.stub}>
                  <View style={[styles.stubFill, { backgroundColor: P.card }]} />
                  {actions}
                </View>
              </>
            ) : null}
          </View>

          {/* Who this business is to CERVICED, read before the menu (owner,
              2026-12-30: up from the foot of the page). */}
          <Text style={[styles.notice, { color: P.sub }]}>{listingNotice(hasLink)}</Text>

          {/* The receipt */}
          <View style={styles.receiptWrap}>
            <View style={[styles.receipt, { backgroundColor: P.card }]}>
              {menu && sections.length > 0 ? (
                <>
                  <View style={styles.receiptHead}>
                    <Text style={[styles.receiptTitle, { color: P.text }]}>{tr('discover.listingPage.theirMenu').toUpperCase()}</Text>
                    <Text style={[styles.receiptCount, { color: P.sub }]}>
                      {trp('discover.listingPage.serviceCount', serviceTotal)}
                    </Text>
                  </View>
                  {sections.map((section, i) => (
                    <View key={section.title ?? `untitled-${i}`} style={styles.receiptSection}>
                      {section.title ? (
                        <Text style={[styles.kicker, { color: P.sub, marginBottom: 2 }]}>{section.title.toUpperCase()}</Text>
                      ) : null}
                      {section.services.map(service => (
                        <ReceiptRow key={service.position} service={service} currency={menu.currency} P={P} />
                      ))}
                    </View>
                  ))}
                  <ReceiptAddOns addOns={menu.addOns} currency={menu.currency} P={P} />
                  <PriceNote readAt={menu.readAt} P={P} />
                </>
              ) : (
                <>
                  <Text style={[styles.receiptTitle, { color: P.text }]}>{tr('discover.listingPage.whatTheyDo').toUpperCase()}</Text>
                  {specialities.map(item => (
                    <View key={item} style={styles.specialityRow}>
                      <Text style={[styles.serviceName, { color: P.text }]}>{item}</Text>
                    </View>
                  ))}
                  <PricesOnTheirPage P={P} />
                </>
              )}
            </View>
            <TornEdge fill={P.card} />
          </View>

          {/* When slots open / Where */}
          {slots || place ? (
            <View style={styles.tiles}>
              {slots ? (
                <View style={[styles.tile, { backgroundColor: P.card }]}>
                  <Text style={[styles.kicker, { color: P.sub }]}>{tr('discover.listingPage.slotsOpen').toUpperCase()}</Text>
                  <Text style={[styles.tileText, { color: P.text }]}>{slots}</Text>
                </View>
              ) : null}
              {place ? (
                <View style={[styles.tile, { backgroundColor: P.card }]}>
                  <Text style={[styles.kicker, { color: P.sub }]}>{tr('discover.listingPage.where').toUpperCase()}</Text>
                  <Text style={[styles.tileText, { color: P.text }]}>{place}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {hasHours ? (
            <View style={[styles.card, { backgroundColor: P.card }]}>
              <OpeningHours hours={hours} P={P} />
            </View>
          ) : null}

          {about || provider.hairTypes?.trim() ? (
            <View style={[styles.card, { backgroundColor: P.card }]}>
              {about ? (
                <>
                  <Text style={[styles.kicker, { color: P.sub }]}>{tr('discover.listingPage.about').toUpperCase()}</Text>
                  <Text style={[styles.about, { color: P.text }]}>{about}</Text>
                </>
              ) : null}
              <ListingDetail
                title={tr('discover.page.hairTypes')}
                text={provider.hairTypes}
                P={P}
                style={about ? { marginTop: 18 } : {}}
              />
            </View>
          ) : null}

          {/* The nudge */}
          <View style={[styles.nudgeCard, { backgroundColor: mist }]}>
            <Text style={[styles.nudgeText, { color: P.text }]}>
              {nudgeSent ? tr('discover.profile.nudged') : tr('discover.listingPage.wantThemHere')}
            </Text>
            {!nudgeSent ? (
              <TouchableOpacity
                style={[styles.nudgeButton, { backgroundColor: P.accent }]}
                onPress={onNudge}
                disabled={nudgePending}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={[styles.nudgeButtonText, { color: P.onAccent }]}>
                  {nudgePending ? tr('shared.newc.sending') : tr('shared.newc.nudge')}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </>
  );
}

/** The ticket's tear line: a band of the card colour with a half-circle
 *  bitten out of each side, and a dashed line between them. */
function TearLine({ P }: { P: AppTheme }) {
  const [width, setWidth] = useState(0);
  return (
    <View
      style={styles.tear}
      onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 ? (
        <Svg width={width} height={NOTCH * 2} style={StyleSheet.absoluteFill}>
          <Path d={tearBand(width)} fill={P.card} />
        </Svg>
      ) : null}
      <Svg height={2} style={styles.tearDash}>
        <Line x1="0" y1="1" x2="100%" y2="1" stroke={P.border} strokeWidth={2} strokeDasharray="6 5" />
      </Svg>
    </View>
  );
}

/** The tear line's band: the full width, less a half-circle at each end. */
export function tearBand(width: number): string {
  const h = NOTCH * 2;
  return `M0 0 H${width} A${NOTCH} ${NOTCH} 0 0 0 ${width} ${h} H0 A${NOTCH} ${NOTCH} 0 0 0 0 0 Z`;
}

/** The receipt's torn bottom edge: a row of teeth in the card colour. */
function TornEdge({ fill }: { fill: string }) {
  const [width, setWidth] = useState(0);
  const path = useMemo(() => {
    if (width <= 0) return '';
    let d = `M0 0 H${width} `;
    for (let x = width; x > 0; x -= TOOTH_W) {
      const mid = Math.max(x - TOOTH_W / 2, 0);
      const end = Math.max(x - TOOTH_W, 0);
      d += `L${mid} ${TOOTH_H} L${end} 0 `;
    }
    return `${d}Z`;
  }, [width]);
  return (
    <View
      style={styles.torn}
      onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {path ? (
        <Svg width={width} height={TOOTH_H}>
          <Path d={path} fill={fill} />
        </Svg>
      ) : null}
    </View>
  );
}

/** A dotted line that runs from a service's name to its price. */
function Leader({ P }: { P: AppTheme }) {
  return (
    <Svg height={2} style={styles.leader}>
      <Line x1="1" y1="1" x2="100%" y2="1" stroke={P.border} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.1 5" />
    </Svg>
  );
}

const ReceiptRow = memo(function ReceiptRow({
  service, currency, P,
}: { service: ListingMenuService; currency: ListingMenu['currency']; P: AppTheme }) {
  const [open, setOpen] = useState(false);
  const price = listingServicePrice(service, currency);
  const duration = listingServiceDuration(service.durationMin);
  const description = service.description?.trim() || null;
  const folds = !!description && description.length > DESCRIPTION_FOLD;
  const body = (
    <>
      <View style={styles.receiptLine}>
        <Text style={[styles.serviceName, { color: P.text, flexShrink: 1 }]}>{service.name}</Text>
        <Leader P={P} />
        {price ? (
          <Text style={[styles.price, { color: P.text }]}>
            {service.priceFrom ? <Text style={[styles.priceFrom, { color: P.sub }]}>{`${tr('discover.listingPage.from')} `}</Text> : null}
            {price}
          </Text>
        ) : null}
      </View>
      {duration ? <Text style={[styles.duration, { color: P.sub }]}>{duration}</Text> : null}
      {description && (open || !folds) ? (
        <Text style={[styles.description, { color: P.sub }]}>{description}</Text>
      ) : null}
      {folds && !open ? (
        <Text style={[styles.readMore, { color: P.accentText }]}>{tr('common.readMore')}</Text>
      ) : null}
    </>
  );
  if (!folds) return <View style={styles.receiptRow}>{body}</View>;
  return (
    <TouchableOpacity
      style={styles.receiptRow}
      onPress={() => setOpen(v => !v)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
    >
      {body}
    </TouchableOpacity>
  );
});

/** Their add-ons, printed on the receipt like the services. */
function ReceiptAddOns({ addOns, currency, P }: { addOns: ListingMenu['addOns']; currency: ListingMenu['currency']; P: AppTheme }) {
  if (addOns.length === 0) return null;
  const symbol = currency === 'EUR' ? '€' : '£';
  return (
    <View style={styles.receiptSection}>
      <Text style={[styles.kicker, { color: P.sub, marginBottom: 2 }]}>{tr('discover.listingPage.addOns').toUpperCase()}</Text>
      {addOns.map((addOn, i) => (
        <View key={`${addOn.name ?? ''}-${i}`} style={[styles.receiptRow, styles.receiptLine]}>
          <Text style={[styles.serviceName, { color: P.text, flexShrink: 1 }]}>{addOn.name}</Text>
          {addOn.price != null ? (
            <>
              <Leader P={P} />
              <Text style={[styles.price, { color: P.text }]}>
                {addOn.price === 0
                  ? tr('discover.listingPage.free')
                  : `+${symbol}${Number.isInteger(addOn.price) ? addOn.price : addOn.price.toFixed(2)}`}
              </Text>
            </>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: { fontFamily: BAKBAK, fontSize: 11, letterSpacing: 1.6 },

  // Ticket
  // iOS casts the shadow from the pieces' own shape, holes included. Android's
  // elevation needs a fill on the view itself, so the ticket sits flat there.
  ticket: {
    marginHorizontal: 18,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 26,
  },
  ticketBody: { paddingTop: 24, paddingHorizontal: 22, paddingBottom: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  ticketBodyAlone: { borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  ticketTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, maxWidth: '55%' },
  pillText: { fontFamily: BAKBAK, fontSize: 11, letterSpacing: 1.4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 20 },
  logo: { width: 64, height: 64, borderRadius: 32 },
  name: { flex: 1, fontFamily: BAKBAK, letterSpacing: 0.5 },
  kind: { fontFamily: JURA, fontWeight: '600', fontSize: 15, lineHeight: 22, marginTop: 16 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  place: { fontFamily: JURA, fontWeight: '500', fontSize: 14, flexShrink: 1 },
  tear: { height: NOTCH * 2, justifyContent: 'center' },
  tearDash: { marginHorizontal: 20 },
  // The stub's content tucks 6 up under the tear line, but its fill starts
  // below it, so it never fills in the bottom of the notches.
  stub: { paddingHorizontal: 22, paddingBottom: 22, marginTop: -6 },
  stubFill: { position: 'absolute', top: 6, left: 0, right: 0, bottom: 0, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },

  // Receipt
  receiptWrap: { marginTop: 32, marginHorizontal: 18 },
  receipt: { borderTopLeftRadius: 6, borderTopRightRadius: 6, paddingTop: 24, paddingHorizontal: 22, paddingBottom: 26 },
  receiptHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  receiptTitle: { fontFamily: BAKBAK, fontSize: 20, letterSpacing: 1 },
  receiptCount: { fontFamily: JURA, fontWeight: '500', fontSize: 13 },
  receiptSection: { marginTop: 22 },
  receiptRow: { paddingVertical: 8 },
  receiptLine: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  leader: { flex: 1, minWidth: 16, marginBottom: 5 },
  serviceName: { fontFamily: JURA, fontWeight: '700', fontSize: 15, lineHeight: 20 },
  price: { fontFamily: BAKBAK, fontSize: 16, lineHeight: 20 },
  priceFrom: { fontFamily: JURA, fontWeight: '500', fontSize: 11 },
  duration: { fontFamily: JURA, fontWeight: '500', fontSize: 13, marginTop: 2 },
  description: { fontFamily: JURA, fontWeight: '500', fontSize: 12.5, lineHeight: 18, marginTop: 4 },
  readMore: { fontFamily: JURA, fontWeight: '700', fontSize: 11.5, marginTop: 4 },
  specialityRow: { paddingVertical: 10 },
  torn: { height: TOOTH_H },

  // Tiles and cards
  tiles: { flexDirection: 'row', gap: 12, marginTop: 28, marginHorizontal: 18 },
  tile: { flex: 1, borderRadius: 20, paddingVertical: 18, paddingHorizontal: 16 },
  tileText: { fontFamily: BAKBAK, fontSize: 19, lineHeight: 23, marginTop: 10 },
  card: { marginTop: 12, marginHorizontal: 18, borderRadius: 20, paddingVertical: 18, paddingHorizontal: 16 },
  about: { fontFamily: JURA, fontWeight: '500', fontSize: 14, lineHeight: 20, marginTop: 8 },

  // Nudge
  nudgeCard: { marginTop: 28, marginHorizontal: 18, borderRadius: 24, paddingVertical: 22, paddingHorizontal: 22 },
  nudgeText: { fontFamily: BAKBAK, fontSize: 18, lineHeight: 24, letterSpacing: 0.4 },
  nudgeButton: { alignSelf: 'flex-start', marginTop: 14, borderRadius: 100, height: 46, paddingHorizontal: 28, justifyContent: 'center' },
  nudgeButtonText: { fontFamily: BAKBAK, fontSize: 14, letterSpacing: 1 },

  // Between the ticket and the receipt, which brings its own 32 on top.
  notice: { fontFamily: JURA, fontWeight: '500', fontSize: 12, lineHeight: 19, marginTop: 22, marginHorizontal: 22, marginBottom: -8 },
});
