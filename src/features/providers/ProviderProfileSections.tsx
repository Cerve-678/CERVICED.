import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { ModalSafeAreaProvider } from "../../components/ModalSafeAreaProvider";

import TabIcon from "../../components/TabIcon";
import { SafeAreaView, WindowControlsInsetProvider } from "../../components/SafeArea";
import type { WeeklyOpeningHoursDay } from "../../services/AvailabilityService";
import { ArcHoursTrack, ArcPhotoArc, ARC_PHOTO_LIMIT } from "./heroes/ArcHero";
import { BlurTiles, BLUR_TILE_LIMIT } from "./heroes/BlurHero";
import type { DbPortfolioItem } from "../../types/database";
import type { ProviderReviewItem } from "./reviewPresentation";
import { HalftoneScreen } from "./heroes/GazetteHero";
import { PaperClip, paperClipHeight } from "./PaperClip";
import { BulldogClip, CALLING_CARD_PAPER } from "./heroes/CallingCardHero";
import {
  PageSection,
  PageSectionHeading,
  pourBandStyle,
  bandEdge,
  pourPalette,
  sectionAccent,
  sectionInk,
  onAccentInk,
  sheetInk,
  showsDividerAbove,
  usePourPalette,
  type PageStylePalette,
  SectionFrame,
  framesOwnSections,
  barePageLineAccent,
  isSolidHex,
  accentFillOf,
  brandBoardColoursOf,
} from "./ProfilePageStyle";
import { STAIR_HEIGHT, STAIR_PHOTO_HEIGHT, STAIR_PHOTO_WIDTH, STAIR_PHOTOS } from "./heroes/SteppedRail";
import { plateMarkEdges } from "./heroes/EmbossedHero";
import { VelvetSheen, velvetMetalInk } from "./heroes/VelvetHero";
import { SectionDivider } from "./pageParts";
import { normalizeExternalBookingUrl } from "./externalBookingLink";
import { groupOpeningHours } from "./page/groupOpeningHours";
import { CrossoverTitle } from "./heroes/CrossoverHero";
import { GlamPanel, GlamSilverBar, glamColour, glamPanelInk } from "./heroes/GlamHero";
import { SpotlightRail } from "./heroes/SpotlightHero";
import { MaisonFoot, MaisonLooks, maisonColours, type MaisonFootLink } from "./heroes/MaisonHero";
import { TonalFoot, TonalLooks, tonalColours, type TonalFootLink } from "./heroes/TonalHero";
import { GLAZE_BOARD_LIMIT, GLAZE_REGULAR, GlazeBoard, GlazeFoot, glazeColours, type GlazeColours, type GlazeFootLink } from "./heroes/GlazeHero";
import { MosaicTable, mosaicDays, mosaicHours, mosaicRule, type MosaicCell } from "./heroes/MosaicHero";
import { CocoaFieldLine, CocoaFieldset, cocoaGlow } from "./heroes/CocoaHero";
import { BlushBox, BlushTitle, blushColours } from "./heroes/BlushHero";
import { PlushSteps, plushColours } from "./heroes/PlushHero";
import { AfterDarkTitle, afterDarkColours } from "./heroes/AfterDarkHero";
import { ZebraHoursRun, ZebraPrep, ZebraQuestions, zebraColours } from "./heroes/ZebraHero";
import { LINEN_SANS, LINEN_SANS_MEDIUM, LinenFolds, LinenReviewCard, LinenTitle, linenColours } from "./heroes/LinenHero";
import { SalonFoot, salonColours, type SalonFootWay } from "./heroes/SalonHero";
import { TEAHOUSE_BODY, TeahouseTitle, teahouseColours } from "./heroes/TeahouseHero";
import { BOARD_RADIUS, BOARD_SANS, BrandBoardPhotos, BrandBoardTitle } from "./heroes/BrandBoardHero";
import { boardLabelOn } from "./heroes/brandBoardColours";
import { BILLBOARD_PAGE, BillboardCards, BillboardConnect, billboardCardItems, billboardColours, type BillboardConnectRow } from "./heroes/BillboardHero";
import { AfterglowTitle, AfterglowWork, afterglowColours } from "./heroes/AfterglowHero";
import { PARLOUR_BODY, PARLOUR_ITALIC, ParlourTitle, parlourColours } from "./heroes/ParlourHero";
import { PinstripeBand, PinstripeBox, PinstripeTitle, pinstripeColours } from "./heroes/PinstripeHero";
import { ZINE_PAPER_INK, ZinePanel, ZineTitle, zineColours } from "./heroes/ZineHero";
import { ReelBox, ReelContactLine, ReelStrip, ReelTitle, reelColours } from "./heroes/ReelHero";
import { BulletinFacts, BulletinPills, BulletinTitle, bulletinBoxBold, bulletinHours, type BulletinPillLine } from "./heroes/BulletinHero";
import { filledOwnSections, ownSectionByline, type OwnSections } from "./ownSections";
import { shortLineItems } from "./page/shortLineItems";
import { ownSectionTitle, sectionLabel } from "./page/sectionTitles";
import { tr, useTranslation } from '../../i18n';
import { accentOnSheet, withAlpha } from '../../constants/providerThemes';

const INLINE_PORTFOLIO_LIMIT = 6;
/** The feature grid (Ledger) holds five: one big, four small. */
const FEATURE_PHOTO_LIMIT = 5;
const PORTFOLIO_WALL_LIMIT = 3;
/** A row that swipes holds every photo but shows about two at a time. */
const SWIPE_GLANCE_LIMIT = 2;
/** Capsule's skyline: two rows of four capsules. */
const CAPSULE_PHOTO_LIMIT = 8;
/** Each capsule's shape (width ÷ height) in turn, so the tops step up and
 *  down while the feet stay level, as on the canvas (120, 150, 104, 136 tall). */
const CAPSULE_PHOTO_SHAPES = [0.6, 0.48, 0.7, 0.54] as const;
const CAPSULE_GAP = 8;
/** Riviera's prints lean a little each way, as if dropped on a table. */
const POLAROID_TILTS = ["-4deg", "3deg", "-2deg", "2.5deg", "-3deg", "1.5deg"] as const;
/** Custom's Prints: a gentler hand than the polaroids. */
const PRINT_TILTS = ["-2.5deg", "2deg", "1.5deg", "-2deg"] as const;
const COLUMN_GAP = 12;
/** Custom's Paper Clips: each photo's share of the row, and its clip's width.
 *  About a third of the clip stands above the photo. */
const CLIP_PHOTO_SHARE = "41%";
const PAPER_CLIP_WIDTH = 18;
const PAPER_CLIP_ABOVE = Math.round(paperClipHeight(PAPER_CLIP_WIDTH) * 0.35);

type SectionPalette = PageStylePalette;

/** A link-only profile's own Specialities section. Link-only profiles carry
 *  no price list, so specialities are the main signal of what they do and get
 *  a section of their own; full providers show them as the first group in
 *  Additional Information instead. */
export const ProviderSpecialitiesSection = React.memo(function ProviderSpecialitiesSection({
  specialities,
  textColor,
  accent,
}: {
  specialities: readonly string[];
  textColor: string;
  accent: string;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  if (specialities.length === 0) return null;
  return (
    <View style={styles.plainSection}>
      <Text style={[styles.plainTitle, { color: textColor }]}>{tr('discover.profile.specialities')}</Text>
      <View style={styles.chipRow}>
        {specialities.map(speciality => (
          <View
            key={speciality}
            style={[styles.chip, { borderColor: `${accent}55`, backgroundColor: `${accent}18` }]}
          >
            <Text style={[styles.chipText, { color: textColor }]}>{speciality}</Text>
          </View>
        ))}
      </View>
    </View>
  );
});

export const ProviderReviewPreviewSection = React.memo(function ProviderReviewPreviewSection({
  reviews,
  loading,
  palette: rawPalette,
  onSeeAll,
}: {
  reviews: ProviderReviewItem[];
  loading: boolean;
  palette: SectionPalette;
  onSeeAll: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Latte: the section's band of the pour, and the ink that reads on it.
  const palette = usePourPalette(rawPalette, "reviews");
  const ink = sectionInk(palette);
  // Desktop: the reviews read like a chat, each name lowercase in the accent.
  // Parlour: in the form's own serif.
  const parlour = !!palette.pageStyle?.parlourPage;
  // Linen: each on a sand card, the stars, their words, a round initial.
  const linen = palette.pageStyle?.linenPage ? linenColours(palette.accent, palette.background) : null;
  const chat = palette.pageStyle?.cards === "window";
  return (
    <PageSection section="reviews" palette={palette}>
      {loading && reviews.length === 0 ? (
        <Text style={[styles.bodyText, { color: ink.sub }, parlour && styles.parlourWords]}>{tr('discover.profile.loadingReviews')}</Text>
      ) : null}
      {!loading && reviews.length === 0 ? (
        <Text style={[styles.bodyText, { color: ink.sub }, parlour && styles.parlourWords]}>{tr('discover.profile.noReviews')}</Text>
      ) : null}
      {linen ? reviews.slice(0, 5).map(review => (
        <LinenReviewCard key={review.id} name={review.name} date={review.date} stars={review.rating} comment={review.comment} colours={linen} />
      )) : reviews.slice(0, 5).map(review => (
        <View key={review.id} style={[styles.review, { borderBottomColor: ink.separator }]}>
          <View style={styles.reviewHeader}>
            <Text style={[styles.reviewer, { color: ink.text }, chat && [styles.chatName, { color: sectionAccent(palette, 4.5) }]]}>{chat ? `${review.name.toLowerCase()}:` : review.name}</Text>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map(star => (
                <TabIcon
                  key={star}
                  name="star"
                  size={12}
                  color={star <= review.rating ? "#FFD700" : ink.border}
                />
              ))}
            </View>
            <Text style={[styles.reviewDate, { color: ink.sub }]}>{review.date}</Text>
          </View>
          {review.comment ? (
            <Text style={[styles.bodyText, { color: ink.sub }, parlour && styles.parlourWords]}>{review.comment}</Text>
          ) : null}
        </View>
      ))}
      <TouchableOpacity style={styles.textButton} onPress={onSeeAll} activeOpacity={0.6}>
        <Text style={[styles.textButtonLabel, { color: ink.text }]}>{tr('discover.profile.seeAllReviews')}</Text>
      </TouchableOpacity>
    </PageSection>
  );
});

export const ProviderOpeningHoursSection = React.memo(function ProviderOpeningHoursSection({
  openingHours,
  loading = false,
  palette: rawPalette,
  sectionStyle,
  compact = false,
}: {
  openingHours: WeeklyOpeningHoursDay[] | null;
  loading?: boolean;
  palette: SectionPalette;
  /** Outline: the section's own place in the side-by-side pair with Contact. */
  sectionStyle?: StyleProp<ViewStyle>;
  /**
   * Outline's half-width frame: days with the same hours folded together
   * ("Monday – Friday"), each name over its hours, as Collage's pair does.
   * A day name beside "10:00am - 6:00pm" is wider than half a phone.
   */
  compact?: boolean;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Latte: the section's band of the pour, and the ink that reads on it.
  const palette = usePourPalette(rawPalette, "hours");
  if (loading) {
    return (
      <View style={[styles.loadingSection, { borderColor: palette.border, backgroundColor: palette.cardBackground }, palette.squareCards && styles.square, sectionStyle]}>
        <Text style={[styles.cardTitle, { color: palette.text }]}>{tr('discover.profile.openingHours')}</Text>
        <View style={[styles.loadingLine, { backgroundColor: palette.separator }]} />
        <View style={[styles.loadingLine, styles.loadingLineShort, { backgroundColor: palette.separator }]} />
      </View>
    );
  }
  if (!openingHours || openingHours.length === 0) return null;
  const ink = sectionInk(palette);
  const today = new Date().getDay();
  // Arc: each day a stop along a dotted track, open days in the accent.
  if (palette.pageStyle?.arcPage) {
    return (
      <PageSection section="hours" palette={palette} style={sectionStyle}>
        <ArcHoursTrack days={openingHours} ink={ink.text} sub={ink.sub} accent={sectionAccent(palette, 3)} closedLabel={tr('discover.profile.closed')} />
      </PageSection>
    );
  }
  // Velvet: each day a pill of brushed metal, no box.
  if (palette.pageStyle?.metalRows) {
    const metalInk = velvetMetalInk(palette.accent);
    return (
      <PageSection section="hours" palette={palette} style={sectionStyle}>
        {openingHours.map(day => (
          <View key={day.dayOfWeek} style={[styles.metalRow, { borderColor: withAlpha(ink.text, 0.6) }]}>
            <VelvetSheen accent={palette.accent} />
            <Text style={[styles.metalLabel, { color: metalInk }, day.dayOfWeek === today && styles.metalToday]}>{day.label}</Text>
            <Text style={[styles.metalValue, { color: metalInk }]}>{day.isOpen ? day.hours : tr('discover.profile.closed')}</Text>
          </View>
        ))}
      </PageSection>
    );
  }
  if (compact) {
    const runs = groupOpeningHours(openingHours);
    return (
      <PageSection section="hours" palette={palette} style={sectionStyle}>
        {runs.map((run, index) => (
          <View
            key={run.label}
            style={[styles.compactHoursRow, { borderBottomColor: ink.separator }, index === runs.length - 1 && styles.lastRow]}
          >
            <Text style={[styles.hoursLabel, styles.centred, { color: ink.sub }]}>{run.label}</Text>
            <Text style={[styles.hoursValue, styles.centred, { color: run.isOpen ? ink.text : ink.sub }]}>
              {run.isOpen ? run.hours : tr('discover.profile.closed')}
            </Text>
          </View>
        ))}
      </PageSection>
    );
  }
  return (
    <PageSection section="hours" palette={palette} style={sectionStyle}>
      {openingHours.map((day, index) => (
        <View
          key={day.dayOfWeek}
          style={[
            styles.hoursRow,
            { borderBottomColor: ink.separator },
            index === openingHours.length - 1 && styles.lastRow,
          ]}
        >
          <Text style={[styles.hoursLabel, { color: day.dayOfWeek === today ? sectionAccent(palette, 4.5) : ink.sub }]}>
            {day.label}
          </Text>
          <Text style={[styles.hoursValue, { color: day.isOpen ? ink.text : ink.sub }]}>
            {day.isOpen ? day.hours : tr('discover.profile.closed')}
          </Text>
        </View>
      ))}
    </PageSection>
  );
});

export type ContactDetails = {
  location: string;
  /** Set only when `location` is a full address the provider made public
   *  ("Always visible"); the area alone isn't worth a map pin. */
  locationMapUrl: string | null;
  phone: string;
  whatsapp: string;
  email: string;
  instagram: string;
  website: string;
  tiktok: string;
};

type ContactKind = "location" | "phone" | "whatsapp" | "email" | "instagram" | "website" | "tiktok";
type ContactRow = { kind: ContactKind; label: string; value: string; url: string | null; publicLink: boolean };

/** The contact rows the provider filled in, in the order the page lists them. */
/** An address always shows in full; an @handle or a web address keeps its lines. */
function linesFor(row: ContactRow, lines: number): number | undefined {
  return row.kind === "location" ? undefined : lines;
}

function contactRowsOf(contact: ContactDetails): ContactRow[] {
  // Providers type their website themselves, often without https://.
  const websiteUrl = normalizeExternalBookingUrl(contact.website);
  return ([
    contact.location
      ? { kind: "location", label: tr('discover.profile.contactRow.location'), value: contact.locationMapUrl ? `${contact.location} ›` : contact.location, url: contact.locationMapUrl, publicLink: true }
      : null,
    contact.phone ? { kind: "phone", label: tr('discover.profile.contactRow.phone'), value: tr('discover.profile.contactAction.message'), url: `sms:${contact.phone.replace(/\s/g, "")}`, publicLink: false } : null,
    contact.whatsapp ? { kind: "whatsapp", label: "WhatsApp", value: "Open ›", url: `https://wa.me/${contact.whatsapp.replace(/[^0-9+]/g, "")}`, publicLink: false } : null,
    contact.email ? { kind: "email", label: tr('discover.profile.contactRow.email'), value: tr('discover.profile.contactAction.send'), url: `mailto:${contact.email}`, publicLink: false } : null,
    contact.instagram ? { kind: "instagram", label: "Instagram", value: `@${contact.instagram} ›`, url: `https://instagram.com/${contact.instagram}`, publicLink: true } : null,
    websiteUrl ? { kind: "website", label: tr('discover.profile.contactRow.website'), value: tr('discover.profile.contactAction.visit'), url: websiteUrl, publicLink: true } : null,
    // Last, as in Get In Touch (providerContactOptions), so the card and the
    // sheet list the same ways in the same order.
    contact.tiktok ? { kind: "tiktok", label: "TikTok", value: `@${contact.tiktok} ›`, url: `https://tiktok.com/@${contact.tiktok}`, publicLink: true } : null,
  ] as (ContactRow | null)[]).filter((row): row is ContactRow => row != null);
}

export const ProviderContactSection = React.memo(function ProviderContactSection({
  contact,
  palette: rawPalette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
  sectionStyle,
  compact = false,
}: {
  contact: ContactDetails;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
  /** Outline: the section's own place in the side-by-side pair with Opening hours. */
  sectionStyle?: StyleProp<ViewStyle>;
  /** Outline's half-width frame: each value under its label, as the hours beside it are. */
  compact?: boolean;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Latte: the section's band of the pour, and the ink that reads on it.
  const palette = usePourPalette(rawPalette, "contact");
  const ink = sectionInk(palette);
  const rows = contactRowsOf(contact);

  // Velvet: each way to get in touch a pill of brushed metal.
  const metal = !!palette.pageStyle?.metalRows;
  const metalInk = velvetMetalInk(palette.accent);
  const rowStyle = metal
    ? [styles.metalRow, { borderColor: withAlpha(ink.text, 0.6) }]
    : [compact ? styles.compactHoursRow : styles.contactRow, { borderBottomColor: ink.separator }];
  return (
    <PageSection section="contact" palette={palette} style={sectionStyle}>
      {rows.map(row => {
        const content = metal ? (
          <>
            <VelvetSheen accent={palette.accent} />
            <Text style={[styles.metalLabel, { color: metalInk }]}>{row.label}</Text>
            <Text style={[styles.metalValue, styles.metalValueRight, { color: metalInk }]} numberOfLines={linesFor(row, 1)}>{row.value}</Text>
          </>
        ) : compact ? (
          <>
            <Text style={[styles.hoursLabel, styles.centred, { color: ink.sub }]}>{row.label}</Text>
            <Text style={[styles.hoursValue, styles.centred, { color: ink.text }]} numberOfLines={linesFor(row, 2)}>{row.value}</Text>
          </>
        ) : (
          <>
            <Text style={[styles.hoursLabel, { color: ink.sub }]}>{row.label}</Text>
            <Text style={[styles.contactValue, { color: ink.text }]} numberOfLines={linesFor(row, 1)}>{row.value}</Text>
          </>
        );
        return row.url ? (
          <TouchableOpacity
            key={row.label}
            style={rowStyle}
            onPress={() => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!))}
            activeOpacity={0.75}
          >
            {content}
          </TouchableOpacity>
        ) : (
          <View key={row.label} style={rowStyle}>
            {content}
          </View>
        );
      })}
      <TouchableOpacity
        style={[styles.contactButton, { backgroundColor: accentFillOf(palette) }]}
        onPress={onGetInTouch}
        activeOpacity={0.8}
      >
        <Text style={[styles.contactButtonText, { color: onAccentInk(accentFillOf(palette)).text }]}>{tr('discover.profile.getInTouch')}</Text>
      </TouchableOpacity>
    </PageSection>
  );
});

/** Statement's icon for each way to get in touch, drawn in the page's
 *  colour on a solid circle of the ink. */
const STATEMENT_CONTACT_ICONS: Record<ContactKind, React.ComponentProps<typeof Ionicons>["name"]> = {
  location: "location",
  phone: "call",
  whatsapp: "logo-whatsapp",
  email: "mail",
  instagram: "logo-instagram",
  website: "globe-outline",
  tiktok: "logo-tiktok",
};

/** What Statement and Glam write for each way in: the area, the handle, or
 *  the plain name of the way in (an address or number stays behind its link). */
function contactLineText(row: ContactRow): string {
  if (row.kind === "location" || row.kind === "instagram" || row.kind === "tiktok") return row.value.replace(/\s*›$/, "");
  return row.label;
}

/** For styles that write contact as bare words, with no icon or label beside
 *  it (Blur, Blush, Pinstripe, Parlour, Zine, Afterglow): a bare @handle reads
 *  the same for Instagram and TikTok, so the app's name goes before it
 *  (owner, 2026-12-23). */
function namedContactLineText(row: ContactRow): string {
  const text = contactLineText(row);
  return row.kind === "instagram" || row.kind === "tiktok" ? `${row.label} ${text}` : text;
}

/**
 * Statement (from the wispylashlondon page, owner 2026-12-09): Contact and
 * Opening hours as one section under "CONTACT / Information". The hours come
 * first, one run of days a line, then the ways to get in touch two across,
 * each beside its icon in a solid circle of the ink, ending on a message here
 * in the app.
 */
export const ProviderIconHoursContact = React.memo(function ProviderIconHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
  variant = "statement",
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
  /** Haze (raehair): small white circles and small spaced capitals, and the
   *  hours left to their own section. */
  variant?: "statement" | "haze";
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sectionInk(palette);
  const haze = variant === "haze";
  const rows = contactRowsOf(contact);
  const runs = !haze && openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const dot = (icon: React.ComponentProps<typeof Ionicons>["name"]) => (
    <View style={[styles.statementDot, haze && styles.hazeDot, { backgroundColor: haze ? "#FFFFFF" : ink.text }]}>
      <Ionicons name={icon} size={haze ? 13 : 17} color={haze ? "#8F8A8B" : palette.background} />
    </View>
  );
  const text = [styles.statementText, haze && styles.hazeText, { color: ink.text }];
  return (
    <PageSection section="contact" palette={palette}>
      {runs.length > 0 ? (
        <View style={styles.statementHours} accessible accessibilityLabel={`${tr('discover.profile.openingHours')}: ${runs.map(run => `${run.label} ${run.isOpen ? run.hours : tr('discover.profile.closed')}`).join(", ")}`}>
          {dot("time")}
          <View style={styles.statementLines}>
            {runs.map(run => (
              <Text key={run.label} style={text}>
                {`${run.label} · ${run.isOpen ? run.hours : tr('discover.profile.closed')}`.toUpperCase()}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
      <View style={styles.statementGrid}>
        {rows.map(row => {
          const content = (
            <>
              {dot(STATEMENT_CONTACT_ICONS[row.kind])}
              <Text style={[text, styles.statementCellText]} numberOfLines={linesFor(row, 2)}>{haze ? contactLineText(row).toUpperCase() : contactLineText(row)}</Text>
            </>
          );
          return row.url ? (
            <TouchableOpacity
              key={row.kind}
              style={styles.statementCell}
              onPress={() => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!))}
              activeOpacity={0.75}
              accessibilityRole="link"
              accessibilityLabel={`${row.label}: ${contactLineText(row)}`}
            >
              {content}
            </TouchableOpacity>
          ) : (
            <View key={row.kind} style={styles.statementCell}>{content}</View>
          );
        })}
        <TouchableOpacity style={styles.statementCell} onPress={onGetInTouch} activeOpacity={0.75} accessibilityRole="button">
          {dot("chatbubble")}
          <Text style={[text, styles.statementCellText]}>{haze ? tr('discover.page.messageLabel').toUpperCase() : tr('discover.page.messageLabel')}</Text>
        </TouchableOpacity>
      </View>
    </PageSection>
  );
});

/**
 * Blur (from the Gills café page, owner 2026-12-09): the ways in as a stack
 * of heavy capitals, the first in the ink and the rest soft, ending on a
 * message here in the app, with a scribble drawn beside them.
 */
export const ProviderBlurContact = React.memo(function ProviderBlurContact({
  contact,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
  scribble,
}: {
  contact: ContactDetails;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
  scribble: React.ReactNode;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sectionInk(palette);
  const rows = contactRowsOf(contact);
  const line = (index: number) => [styles.blurContactLine, { color: index === 0 ? ink.text : ink.sub }];
  return (
    <PageSection section="contact" palette={palette}>
      <View style={styles.blurContact}>
        <View style={styles.blurContactLines}>
          {rows.map((row, index) => (
            row.url ? (
              <TouchableOpacity
                key={row.kind}
                onPress={() => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!))}
                activeOpacity={0.75}
                hitSlop={{ top: 4, bottom: 4 }}
                accessibilityRole="link"
                accessibilityLabel={`${row.label}: ${contactLineText(row)}`}
              >
                <Text style={line(index)} numberOfLines={linesFor(row, 1)}>{namedContactLineText(row).toUpperCase()}</Text>
              </TouchableOpacity>
            ) : (
              <Text key={row.kind} style={line(index)} numberOfLines={linesFor(row, 2)}>{namedContactLineText(row).toUpperCase()}</Text>
            )
          ))}
          <TouchableOpacity onPress={onGetInTouch} activeOpacity={0.75} hitSlop={{ top: 4, bottom: 4 }} accessibilityRole="button">
            <Text style={line(rows.length)}>{tr('discover.page.messageLabel').toUpperCase()}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.blurContactScribble} accessible={false} importantForAccessibility="no-hide-descendants">{scribble}</View>
      </View>
    </PageSection>
  );
});

/**
 * Glam (from the Style & Grace page, owner 2026-12-09): Opening hours on a
 * glowing panel of the accent, the days and their hours split by a line;
 * Contact on another, each way in as a dark pill under its icon, ending on a
 * message in the app; then a silver bar the width of the page for the area.
 */
/**
 * Maison (from the kabelluxehair.co shop pages, owner 2026-12-11): the ways
 * in and the hours as the page's dark foot, under the name as a wordmark.
 * The area is the line under the name, so it isn't a way in here.
 */
export const ProviderMaisonFoot = React.memo(function ProviderMaisonFoot({
  name,
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  name: string;
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const links: MaisonFootLink[] = contactRowsOf(contact)
    .filter(row => row.kind !== "location")
    .map(row => ({
      key: row.kind,
      label: row.label,
      a11y: `${row.label}: ${contactLineText(row)}`,
      onPress: () => {
        if (row.url) (row.publicLink ? onOpenPublicLink : onOpenLink)(row.url);
      },
    }));
  links.push({ key: "message", label: tr('discover.page.messageLabel'), a11y: tr('discover.page.messageLabel'), onPress: onGetInTouch });
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const colours = isSolidHex(palette.accent) && isSolidHex(palette.background)
    ? maisonColours(accentFillOf(palette), palette.background)
    : maisonColours("#3B3531", "#F2F0EC");
  return <MaisonFoot name={name} location={contact.location} links={links} hours={runs} colours={colours} fontKey={palette.pageStyle?.titleFontKey} />;
});

/**
 * Tonal (after rhodeskin.com, owner 2026-12-11): the page's foot on a card,
 * the hours, the ways in and the area in columns as rhode's footer, a
 * Message box in the shape of its email sign-up, and the name very big.
 */
export const ProviderTonalFoot = React.memo(function ProviderTonalFoot({
  name,
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  name: string;
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const links: TonalFootLink[] = contactRowsOf(contact)
    .filter(row => row.kind !== "location")
    .map(row => ({
      key: row.kind,
      label: row.label,
      a11y: `${row.label}: ${contactLineText(row)}`,
      onPress: () => {
        if (row.url) (row.publicLink ? onOpenPublicLink : onOpenLink)(row.url);
      },
    }));
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const colours = isSolidHex(palette.accent) && isSolidHex(palette.background)
    ? tonalColours(palette.accent, palette.background, palette.roleCard)
    : tonalColours("#67645E", "#FFFFFF");
  return (
    <TonalFoot
      name={name}
      location={contact.location}
      links={links}
      hours={runs}
      colours={colours}
      onMessage={onGetInTouch}
      hoursTitle={ownSectionTitle(palette.sectionTitles, "hours")}
      contactTitle={ownSectionTitle(palette.sectionTitles, "contact")}
    />
  );
});

/** Glaze's colours worked from a section's palette, or its own pinks when
 *  the page isn't one solid colour. */
export function glazeColoursOf(palette: SectionPalette): GlazeColours {
  return isSolidHex(palette.accent) && isSolidHex(palette.background)
    ? glazeColours(palette.accent, palette.background)
    : glazeColours("#6E1F3F", "#F6DDE3");
}

/**
 * Glaze (after the pink haircare shop page, owner 2026-12-17): the page's
 * foot on a card, the ways in, hours and area in columns, a Message box with
 * a Send pill as the reference's sign-up, and the name very big in the ink.
 */
export const ProviderGlazeFoot = React.memo(function ProviderGlazeFoot({
  name,
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  name: string;
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const links: GlazeFootLink[] = contactRowsOf(contact)
    .filter(row => row.kind !== "location")
    .map(row => ({
      key: row.kind,
      label: row.label,
      a11y: `${row.label}: ${contactLineText(row)}`,
      onPress: () => {
        if (row.url) (row.publicLink ? onOpenPublicLink : onOpenLink)(row.url);
      },
    }));
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  return (
    <GlazeFoot
      name={name}
      location={contact.location}
      links={links}
      hours={runs}
      colours={glazeColoursOf(palette)}
      onMessage={onGetInTouch}
      contactTitle={ownSectionTitle(palette.sectionTitles, "contact")}
      hoursTitle={ownSectionTitle(palette.sectionTitles, "hours")}
    />
  );
});

/**
 * Mosaic (from the stylezbyjordy page, owner 2026-12-14): the hours and the
 * ways in as two tables of their own, each under its own title. They used to
 * carry the policy table on, which ran the deposit, the hours and Instagram
 * together in one grid (owner, 2026-12-14: "mixes contact and hours and
 * deposit, needs to be split up").
 */
export const ProviderMosaicHoursContact = React.memo(function ProviderMosaicHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sectionInk(palette);
  const rule = mosaicRule(ink.text);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  // A cell a run of days: the days over their hours.
  const hours: MosaicCell[] = runs.map(run => ({
    key: run.label,
    label: mosaicDays(run.label),
    lines: [run.isOpen && run.hours ? mosaicHours(run.hours) : tr('discover.profile.closed')],
  }));
  const ways: MosaicCell[] = [
    { key: "message", label: tr('discover.page.messageLabel'), lines: [tr('discover.page.hereInTheApp')], onPress: onGetInTouch },
    ...contactRowsOf(contact).map(row => ({
      key: row.kind,
      label: row.label,
      lines: [contactLineText(row)],
      onPress: row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
    })),
  ];
  return (
    <>
      {hours.length > 0 ? (
        <PageSection section="hours" palette={palette} bare>
          <MosaicTable cells={hours} ink={ink.text} sub={ink.sub} rule={rule} />
        </PageSection>
      ) : null}
      <PageSection section="contact" palette={palette} bare>
        <MosaicTable cells={ways} ink={ink.text} sub={ink.sub} rule={rule} />
      </PageSection>
    </>
  );
});

/**
 * Blush (from the mercicosmetixs page, owner 2026-12-14): Contact and Opening
 * hours side by side in the same boxes as the deposit, wobbly edges and a
 * wobbly ring round each, contact filled and hours outlined. The titles share
 * a row so the two boxes start level.
 */
export const ProviderBlushHoursContact = React.memo(function ProviderBlushHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const blush = blushColours(palette.accent, palette.background);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const ways = contactRowsOf(contact);
  const line = (filled: boolean) => [styles.blushLine, { color: filled ? blush.onCard : blush.title }];
  return (
    // Not a PageSection: each box brings its own title.
    <View style={styles.blushSection}>
      <View style={[styles.blushPair, styles.blushTitles]}>
        <View style={styles.blushCell}>
          <BlushTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colour={blush.title} glow={blush.glow} size={22} />
        </View>
        {runs.length > 0 ? (
          <View style={styles.blushCell}>
            <BlushTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colour={blush.title} glow={blush.glow} size={22} />
          </View>
        ) : null}
      </View>
      <View style={styles.blushPair}>
        <View style={styles.blushCell}>
          <BlushBox colour={blush.card} filled>
            <TouchableOpacity onPress={onGetInTouch} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr('discover.page.messageLabel')}>
              <Text style={line(true)}>{tr('discover.page.messageLabel').toUpperCase()}</Text>
            </TouchableOpacity>
            {ways.map(row => {
              const text = <Text style={line(true)}>{namedContactLineText(row).toUpperCase()}</Text>;
              return row.url ? (
                <TouchableOpacity
                  key={row.kind}
                  onPress={() => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!))}
                  activeOpacity={0.7}
                  accessibilityRole="link"
                  accessibilityLabel={`${row.label}: ${contactLineText(row)}`}
                >
                  {text}
                </TouchableOpacity>
              ) : (
                <View key={row.kind} accessible accessibilityLabel={`${row.label}: ${contactLineText(row)}`}>{text}</View>
              );
            })}
          </BlushBox>
        </View>
        {runs.length > 0 ? (
          <View style={styles.blushCell}>
            <BlushBox colour={blush.card} filled={false}>
              {runs.map(run => (
                <Text key={run.label} style={line(false)}>
                  {`${mosaicDays(run.label)} ${run.isOpen && run.hours ? mosaicHours(run.hours) : tr('discover.profile.closed')}`.toUpperCase()}
                </Text>
              ))}
            </BlushBox>
          </View>
        ) : null}
      </View>
    </View>
  );
});

/**
 * Cocoa (from the bookdivineglow page, owner 2026-12-14): Opening hours and
 * Contact side by side in two outlined boxes on the cocoa band, each box's
 * glowing script title breaking its top line.
 */
export const ProviderCocoaHoursContact = React.memo(function ProviderCocoaHoursContact({
  contact,
  openingHours,
  palette: rawPalette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const palette = usePourPalette(rawPalette, "contact");
  const ink = sectionInk(palette);
  const band = isSolidHex(palette.background) ? palette.background : "#3E2B23";
  const glow = cocoaGlow(palette.accent, band);
  const line = withAlpha(ink.sub, 0.7);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const ways = contactRowsOf(contact);
  return (
    // Its own band rather than a PageSection: the boxes' titles are its titles.
    <View style={pourBandStyle(palette)}>
      {bandEdge(palette)}
      <View style={styles.cocoaDuo}>
        {runs.length > 0 ? (
          <CocoaFieldset title={ownSectionTitle(palette.sectionTitles, "hours") ?? tr('discover.page.tonalHours')} band={band} line={line} glow={glow}>
            {runs.map(run => (
              <CocoaFieldLine
                key={run.label}
                label={mosaicDays(run.label)}
                value={run.isOpen && run.hours ? mosaicHours(run.hours) : tr('discover.profile.closed')}
                ink={ink.text}
                sub={ink.sub}
              />
            ))}
          </CocoaFieldset>
        ) : null}
        <CocoaFieldset title={sectionLabel(palette.sectionTitles, "contact")} band={band} line={line} glow={glow}>
          <CocoaFieldLine label={tr('discover.page.messageLabel')} value="" ink={ink.text} sub={ink.sub} onPress={onGetInTouch} />
          {ways.map(row => (
            <CocoaFieldLine
              key={row.kind}
              label={row.label}
              value={contactLineText(row)}
              ink={ink.text}
              sub={ink.sub}
              onPress={row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined}
            />
          ))}
        </CocoaFieldset>
      </View>
    </View>
  );
});

/**
 * Bulletin (from the Lamin Label page, owner 2026-12-14): the hours and the
 * ways in side by side under heavy lowercase titles, each line in a rounded
 * outlined pill with its day or kind in small capitals over it. The titles
 * share a row of their own, bottom-aligned, so the two columns' pills start
 * on the same line even when one title wraps and the other doesn't (owner,
 * 2026-12-14: "business hours contact info don't start same line").
 */
export const ProviderBulletinHoursContact = React.memo(function ProviderBulletinHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sectionInk(palette);
  const page = isSolidHex(palette.background) ? palette.background : "#FFFFFF";
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const hours: BulletinPillLine[] = runs.map(run => ({
    key: run.label,
    over: run.label,
    text: run.isOpen && run.hours ? bulletinHours(run.hours) : tr('discover.profile.closed'),
  }));
  const ways: BulletinPillLine[] = [
    { key: "message", over: tr('discover.page.messageLabel'), text: tr('discover.page.hereInTheApp'), onPress: onGetInTouch },
    ...contactRowsOf(contact).map(row => ({
      key: row.kind,
      over: row.label,
      text: contactLineText(row),
      onPress: row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
    })),
  ];
  return (
    // Not a PageSection: each column brings its own title.
    <View style={styles.bulletinSection}>
      <View style={[styles.bulletinDuo, styles.bulletinTitles]}>
        {hours.length > 0 ? (
          <View style={styles.bulletinTitleCell}>
            <BulletinTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} ink={ink.text} align="center" />
          </View>
        ) : null}
        <View style={styles.bulletinTitleCell}>
          <BulletinTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} ink={ink.text} align="center" />
        </View>
      </View>
      <View style={styles.bulletinDuo}>
        {hours.length > 0 ? <BulletinPills lines={hours} ink={ink.text} sub={ink.sub} page={page} /> : null}
        <BulletinPills
          lines={ways}
          ink={ink.text}
          sub={ink.sub}
          page={page}
        />
      </View>
    </View>
  );
});

/**
 * Plush (from the "LASHED by …" Acuity page, owner 2026-12-17): the hours
 * and the ways in as two columns between fine rules of their colour, split
 * by one more. Titles and times in their colour, the days in small spaced
 * capitals, each way in beside its icon in a fine circle.
 */
export const ProviderPlushHoursContact = React.memo(function ProviderPlushHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sectionInk(palette);
  const colours = plushColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#0E0B0C");
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const ways = contactRowsOf(contact);
  const way = (key: string, icon: React.ComponentProps<typeof Ionicons>["name"], text: string, label: string, onPress?: () => void) => {
    const body = (
      <View style={styles.plushWay}>
        <View style={[styles.plushWayIcon, { borderColor: ink.text }]}>
          <Ionicons name={icon} size={9} color={ink.text} />
        </View>
        <Text style={[styles.plushWayText, { color: ink.text }]} numberOfLines={key === "location" ? undefined : 2}>{text}</Text>
      </View>
    );
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    // Not a PageSection: each column brings its own title.
    <View style={[styles.plushDuo, { borderColor: colours.rule }]}>
      {runs.length > 0 ? (
        <View style={[styles.plushHours, { borderRightColor: colours.rule }]}>
          <Text accessibilityRole="header" style={[styles.plushColumnTitle, { color: colours.text }]}>{sectionLabel(palette.sectionTitles, "hours").toUpperCase()}</Text>
          {runs.map(run => (
            <View key={run.label} style={styles.plushRun}>
              <Text style={[styles.plushTime, { color: colours.text }]}>{run.isOpen && run.hours ? run.hours : tr('discover.profile.closed').toUpperCase()}</Text>
              <Text style={[styles.plushDays, { color: ink.text }]}>{run.label.toUpperCase()}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.plushContact}>
        <Text accessibilityRole="header" style={[styles.plushColumnTitle, { color: colours.text }]}>{sectionLabel(palette.sectionTitles, "contact").toUpperCase()}</Text>
        <View style={styles.plushWays}>
          {way("message", "chatbubble-outline", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
          {ways.map(row => way(
            row.kind,
            STATEMENT_CONTACT_ICONS[row.kind],
            contactLineText(row),
            row.label,
            row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
          ))}
        </View>
      </View>
    </View>
  );
});

/**
 * Zebra (from the greige esthetician Acuity pages, owner 2026-12-17): the
 * ways in and the hours in two boxes on paper. "Contact Info" lists each way
 * in beside a dot, then "Location" and the area; "Opening Hours" puts each
 * run's times on a tag of their colour (a closed day outlined), the days in
 * heavy small capitals under it.
 */
export const ProviderZebraHoursContact = React.memo(function ProviderZebraHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = zebraColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#ECEAE7");
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const rows = contactRowsOf(contact);
  const area = rows.find(row => row.kind === "location");
  const ways = rows.filter(row => row.kind !== "location");
  const box = [styles.zebraBox, { borderColor: colours.line, backgroundColor: colours.card }];
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = (
      <View style={styles.zebraWay}>
        <View style={[styles.zebraDot, { backgroundColor: colours.ink }]} />
        <Text style={[styles.zebraWayText, { color: colours.ink }]} numberOfLines={key === "location" ? undefined : 2}>{text}</Text>
      </View>
    );
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    // Not a PageSection: each box brings its own title.
    <View style={styles.zebraDuo}>
      <View style={box}>
        <Text accessibilityRole="header" style={[styles.zebraBoxTitle, { color: colours.ink }]}>{sectionLabel(palette.sectionTitles, "contact")}</Text>
        <View style={styles.zebraWays}>
          {ways.map(row => way(
            row.kind,
            contactLineText(row),
            row.label,
            row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
          ))}
          {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
        </View>
        {area ? (
          <>
            <Text style={[styles.zebraBoxSubtitle, { color: colours.ink }]}>{area.label}</Text>
            {area.url ? (
              <TouchableOpacity onPress={() => onOpenPublicLink(area.url!)} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={`${area.label}: ${contactLineText(area)}`}>
                <Text style={[styles.zebraArea, { color: colours.soft }]}>{contactLineText(area)}</Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.zebraArea, { color: colours.soft }]}>{contactLineText(area)}</Text>
            )}
          </>
        ) : null}
      </View>
      {runs.length > 0 ? (
        <View style={box}>
          <Text accessibilityRole="header" style={[styles.zebraBoxTitle, { color: colours.ink }]}>{sectionLabel(palette.sectionTitles, "hours")}</Text>
          {runs.map(run => (
            <ZebraHoursRun key={run.label} days={run.label} hours={run.isOpen && run.hours ? run.hours : null} colours={colours} />
          ))}
        </View>
      ) : null}
    </View>
  );
});

/**
 * Afterglow (owner, 2026-12-19): "open hours" and "find me" as two centred
 * columns straight on the page. With no hours set the contact takes the row.
 */
/**
 * Pinstripe (owner, 2026-12-19): "Opening Hours" and "Get in Touch" in two
 * outlined boxes side by side. With no hours set the contact takes the row.
 */
export const ProviderPinstripeHoursContact = React.memo(function ProviderPinstripeHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = pinstripeColours(palette.accent, palette.background);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = <Text style={[styles.pinstripeLine, { color: colours.soft }]}>{text}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    <View style={styles.pinstripeDuo}>
      {runs.length > 0 ? (
        <PinstripeBox colours={colours}>
          <PinstripeTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colours={colours} small />
          {runs.map(run => (
            <Text key={run.label} style={[styles.pinstripeLine, { color: colours.soft }]}>
              <Text style={[styles.pinstripeDays, { color: colours.ink }]}>{run.label}</Text>
              {` ${run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}`}
            </Text>
          ))}
        </PinstripeBox>
      ) : null}
      <PinstripeBox colours={colours}>
        <PinstripeTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colours={colours} small />
        {contactRowsOf(contact).map(row => way(
          row.kind,
          namedContactLineText(row),
          row.label,
          row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
        ))}
        {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
      </PinstripeBox>
    </View>
  );
});

/**
 * Parlour (owner, 2026-12-20): "Hours" and "Find me" as two columns on the
 * panel, under one hairline. With no hours set the contact takes the row.
 */
export const ProviderParlourHoursContact = React.memo(function ProviderParlourHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = parlourColours(palette.accent, palette.background);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = <Text style={[styles.parlourLine, { color: colours.ink }]}>{text}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    <View>
      {palette.pageStyle?.divider ? <SectionDivider divider={palette.pageStyle.divider} accent={colours.accent} /> : null}
      <View style={styles.parlourDuo}>
        {runs.length > 0 ? (
          <View style={styles.parlourColumn}>
            <ParlourTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colours={colours} small />
            {runs.map(run => (
              <View key={run.label}>
                <Text style={[styles.parlourLine, styles.parlourDays, { color: colours.soft }]}>{run.label}</Text>
                <Text style={[styles.parlourLine, { color: colours.ink }]}>{run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.parlourColumn}>
          <ParlourTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colours={colours} small />
          {contactRowsOf(contact).map(row => way(
            row.kind,
            namedContactLineText(row),
            row.label,
            row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
          ))}
          {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
        </View>
      </View>
    </View>
  );
});

/**
 * Linen (owner, 2026-12-24): "Hours" and "Find me" as two columns, each
 * under a small spaced label. With no hours set the contact takes the row.
 */
export const ProviderLinenHoursContact = React.memo(function ProviderLinenHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = linenColours(palette.accent, palette.background);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = <Text style={[styles.linenLine, { color: colours.soft }]}>{text}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    <View style={styles.linenDuo}>
      {runs.length > 0 ? (
        <View style={styles.linenColumn}>
          <LinenTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colours={colours} small />
          {runs.map(run => (
            <Text key={run.label} style={[styles.linenLine, { color: colours.soft }]}>
              {`${run.label}  `}
              <Text style={{ color: colours.ink }}>{run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}</Text>
            </Text>
          ))}
        </View>
      ) : null}
      <View style={styles.linenColumn}>
        <LinenTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colours={colours} small />
        {contactRowsOf(contact).map(row => way(
          row.kind,
          namedContactLineText(row),
          row.label,
          row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
        ))}
        {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
      </View>
    </View>
  );
});

/**
 * Salon (owner, 2026-12-30): the page's dark foot, "See you soon", then
 * Hours and Find me as two columns and Book across it. Find me is their area
 * (never the address, owner's brief), their handles and a message here in
 * the app. With no hours set, Find me takes the row.
 */
export const ProviderSalonFoot = React.memo(function ProviderSalonFoot({
  area,
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
  onBookNow,
}: {
  /** Their area ("Walthamstow"), never the street address. */
  area: string;
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
  onBookNow?: (() => void) | undefined;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const place = area.trim();
  const ways: SalonFootWay[] = [
    ...(place ? [{ key: "area", text: place, label: tr('discover.profile.contactRow.location') }] : []),
    ...contactRowsOf(contact)
      .filter(row => row.kind !== "location")
      .map(row => ({
        key: row.kind,
        text: namedContactLineText(row),
        label: row.label,
        onPress: row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
      })),
    { key: "message", text: tr('discover.page.hereInTheApp'), label: tr('discover.page.messageLabel'), onPress: onGetInTouch },
  ];
  const colours = isSolidHex(palette.accent) && isSolidHex(palette.background)
    ? salonColours(palette.accent, palette.background)
    : salonColours("#A8332B", "#FFFFFF");
  return (
    <SalonFoot
      hours={runs}
      ways={ways}
      hoursTitle={ownSectionTitle(palette.sectionTitles, "hours")}
      contactTitle={ownSectionTitle(palette.sectionTitles, "contact")}
      onBook={onBookNow}
      colours={colours}
    />
  );
});

/**
 * Teahouse (owner, 2026-12-30): "Hours" and "Find me" as two columns on a
 * white card under a brown rule, so the board's white is a surface of the
 * page too. With no hours set the contact takes the card.
 */
export const ProviderTeahouseHoursContact = React.memo(function ProviderTeahouseHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = teahouseColours(palette.accent, palette.background);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = <Text style={[styles.teahouseLine, { color: colours.onWhite }]}>{text}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    <View style={[styles.teahouseFoot, { borderTopColor: colours.panel }]}>
      <View style={[styles.teahouseCard, { backgroundColor: colours.white }]}>
        {runs.length > 0 ? (
          <View style={styles.teahouseColumn}>
            <TeahouseTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colours={colours} small />
            {runs.map(run => (
              <Text key={run.label} style={[styles.teahouseLine, { color: colours.onWhite }]}>
                {`${run.label}\n`}
                {run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.teahouseColumn}>
          <TeahouseTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colours={colours} small />
          {contactRowsOf(contact).map(row => way(
            row.kind,
            namedContactLineText(row),
            row.label,
            row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
          ))}
          {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
        </View>
      </View>
    </View>
  );
});

/**
 * Brand board (owner, 2026-12-30): "Hours" and "Find me" side by side on the
 * board's deep tile. With no hours set the ways in take the tile.
 */
export const ProviderBrandBoardHoursContact = React.memo(function ProviderBrandBoardHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = brandBoardColoursOf(palette);
  const tile = colours.deep;
  const label = boardLabelOn(colours, tile);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const way = (key: string, text: string, a11y: string, onPress?: () => void) => {
    const body = <Text style={[styles.boardLine, { color: tile.ink }]}>{text}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`${a11y}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    <View style={[styles.boardDuo, { backgroundColor: tile.hex, borderColor: colours.line }]}>
      {runs.length > 0 ? (
        <View style={styles.boardColumn}>
          <BrandBoardTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colour={label} />
          {runs.map(run => (
            <Text key={run.label} style={[styles.boardLine, { color: tile.ink }]}>
              {`${run.label}  ${run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}`}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={styles.boardColumn}>
        <BrandBoardTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colour={label} />
        {contactRowsOf(contact).map(row => way(
          row.kind,
          namedContactLineText(row),
          row.label,
          row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
        ))}
        {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
      </View>
    </View>
  );
});

/**
 * Zine (owner, 2026-12-19): "Opening Hours" and "Find me" side by side on a
 * torn panel of newsprint. With no hours set the contact takes the panel.
 */
export const ProviderZineHoursContact = React.memo(function ProviderZineHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = zineColours(accentFillOf(palette), isSolidHex(palette.background) ? palette.background : "#29292B");
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = <Text style={styles.zineLine}>{text}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    <ZinePanel colours={colours}>
      <View style={styles.zineDuo}>
        {runs.length > 0 ? (
          <View style={styles.zineColumn}>
            <ZineTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colours={colours} small room={140} />
            {runs.map(run => (
              <Text key={run.label} style={styles.zineLine}>
                <Text style={styles.zineDays}>{run.label}</Text>
                {` ${run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}`}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.zineColumn}>
          <ZineTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colours={colours} small room={140} />
          {contactRowsOf(contact).map(row => way(
            row.kind,
            namedContactLineText(row),
            row.label,
            row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
          ))}
          {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
        </View>
      </View>
    </ZinePanel>
  );
});

export const ProviderAfterglowHoursContact = React.memo(function ProviderAfterglowHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = afterglowColours(palette.accent, palette.background);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const ink = { color: colours.ink };
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = <Text style={[styles.afterglowLine, ink]}>{text}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    // Not a PageSection: each column brings its own title.
    <View style={styles.afterglowDuo}>
      {runs.length > 0 ? (
        <View style={styles.afterglowColumn}>
          <AfterglowTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colours={colours} small />
          {runs.map(run => (
            <View key={run.label}>
              <Text style={[styles.afterglowLine, styles.afterglowDays, ink]}>{run.label}</Text>
              <Text style={[styles.afterglowLine, { color: colours.soft }]}>{run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.afterglowColumn}>
        <AfterglowTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colours={colours} small />
        {contactRowsOf(contact).map(row => way(
          row.kind,
          namedContactLineText(row),
          row.label,
          row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
        ))}
        {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
      </View>
    </View>
  );
});

/**
 * After Dark (from the dark "LASHED by …" Acuity page, owner 2026-12-17):
 * "Working hours" and "Find me" as two columns split by a fine rule, each
 * title a serif word beside a glowing script one. The days and hours in
 * small spaced capitals with a closed day as a chip in the ink; the area
 * and the ways in as small capitals under "Find me".
 */
export const ProviderAfterDarkHoursContact = React.memo(function ProviderAfterDarkHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colours = afterDarkColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#0A0909");
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const ways = contactRowsOf(contact);
  const way = (key: string, text: string, label: string, onPress?: () => void) => {
    const body = <Text style={[styles.afterDarkWay, { color: colours.ink }]} numberOfLines={key === "location" ? undefined : 2}>{text.toUpperCase()}</Text>;
    return onPress ? (
      <TouchableOpacity key={key} onPress={onPress} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>{body}</TouchableOpacity>
    ) : <View key={key}>{body}</View>;
  };
  return (
    // Not a PageSection: each column brings its own title.
    <View style={styles.afterDarkDuo}>
      {runs.length > 0 ? (
        <View style={[styles.afterDarkHours, { borderRightColor: colours.rule }]}>
          <AfterDarkTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} colours={colours} small align="left" />
          {runs.map(run => (
            <View key={run.label} style={styles.afterDarkRun}>
              <Text style={[styles.afterDarkSmall, styles.afterDarkDays, { color: colours.ink }]}>{run.label.toUpperCase()}</Text>
              {run.isOpen && run.hours ? (
                <Text style={[styles.afterDarkSmall, { color: colours.ink }]}>{run.hours.toUpperCase()}</Text>
              ) : (
                <View style={[styles.afterDarkClosed, { backgroundColor: colours.ink }]}>
                  <Text style={[styles.afterDarkSmall, styles.afterDarkClosedText, { color: colours.ground }]}>{tr('discover.profile.closed').toUpperCase()}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      ) : null}
      <View style={[styles.afterDarkContact, runs.length === 0 && styles.afterDarkContactAlone]}>
        <AfterDarkTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} colours={colours} small align="left" />
        <View style={styles.afterDarkWays}>
          {ways.map(row => way(
            row.kind,
            contactLineText(row),
            row.label,
            row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
          ))}
          {way("message", tr('discover.page.hereInTheApp'), tr('discover.page.messageLabel'), onGetInTouch)}
        </View>
      </View>
    </View>
  );
});

/**
 * Reel (from the "Hair by Melody" Acuity page, owner 2026-12-17): the hours
 * and the ways in side by side, each in a box outlined in their colour with
 * its title inside its top: "OPENING" over "Hours" in script, "GET IN" over
 * "Touch". Each way in has its icon in a small circle of their colour.
 */
export const ProviderReelHoursContact = React.memo(function ProviderReelHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sectionInk(palette);
  const colours = reelColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#FFFFFF");
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const ways = contactRowsOf(contact);
  return (
    // Not a PageSection: each box brings its own title.
    <View style={styles.reelDuo}>
      {runs.length > 0 ? (
        <ReelBox line={colours.script}>
          <ReelTitle section="hours" custom={ownSectionTitle(palette.sectionTitles, "hours")} title={sectionLabel(palette.sectionTitles, "hours")} ink={ink.text} script={colours.script} size="box" />
          {runs.map(run => (
            <View key={run.label} style={styles.reelHoursRun}>
              <Text style={[styles.reelHoursDays, { color: ink.text }]}>{run.label.toUpperCase()}</Text>
              <Text style={[styles.reelHoursTime, { color: ink.sub }]}>
                {run.isOpen && run.hours ? run.hours : tr('discover.profile.closed')}
              </Text>
            </View>
          ))}
        </ReelBox>
      ) : null}
      <ReelBox line={colours.script}>
        <ReelTitle section="contact" custom={ownSectionTitle(palette.sectionTitles, "contact")} title={sectionLabel(palette.sectionTitles, "contact")} ink={ink.text} script={colours.script} size="box" />
        <View style={styles.reelWays}>
          <ReelContactLine icon="chatbubble-outline" text={tr('discover.page.hereInTheApp')} label={tr('discover.page.messageLabel')} ink={ink.text} colours={colours} onPress={onGetInTouch} />
          {ways.map(row => (
            <ReelContactLine
              key={row.kind}
              icon={STATEMENT_CONTACT_ICONS[row.kind]}
              text={contactLineText(row)}
              label={row.label}
              ink={ink.text}
              colours={colours}
              onPress={row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined}
            />
          ))}
        </View>
      </ReelBox>
    </View>
  );
});

export const ProviderGlamHoursContact = React.memo(function ProviderGlamHoursContact({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const colour = glamColour(palette.accent, palette.background);
  const panel = glamPanelInk(colour);
  // The area has its own bar, so the pills are the ways to get in touch.
  const rows = contactRowsOf(contact).filter(row => row.kind !== "location");
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const pill = (key: string, icon: React.ComponentProps<typeof Ionicons>["name"], text: string, onPress: () => void, label: string) => (
    <TouchableOpacity key={key} style={styles.glamCell} onPress={onPress} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={label}>
      <Ionicons name={icon} size={18} color={panel.text} />
      <View style={[styles.glamPill, { backgroundColor: panel.pill }]}>
        <Text style={[styles.glamPillText, { color: panel.pillText }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {text.toUpperCase()}
        </Text>
      </View>
    </TouchableOpacity>
  );
  return (
    <View style={styles.glamWrap}>
      {runs.length > 0 ? (
        <>
          <PageSectionHeading section="hours" palette={palette} />
          <GlamPanel accent={colour}>
            <View style={styles.glamHours}>
              <View style={styles.glamHoursSide}>
                {runs.map(run => (
                  <Text key={run.label} style={[styles.glamHoursText, { color: panel.text }]}>{run.label.toUpperCase()}</Text>
                ))}
              </View>
              <View style={[styles.glamHoursRule, { backgroundColor: panel.text }]} />
              <View style={styles.glamHoursSide}>
                {runs.map(run => (
                  <Text key={run.label} style={[styles.glamHoursText, { color: panel.text }]}>
                    {(run.isOpen ? run.hours : tr('discover.profile.closed'))?.toUpperCase()}
                  </Text>
                ))}
              </View>
            </View>
          </GlamPanel>
          <View style={styles.glamGap} />
        </>
      ) : null}
      <PageSectionHeading section="contact" palette={palette} />
      <GlamPanel accent={colour}>
        <View style={styles.glamPills}>
          {rows.map(row =>
            pill(
              row.kind,
              STATEMENT_CONTACT_ICONS[row.kind],
              contactLineText(row),
              () => (row.url ? (row.publicLink ? onOpenPublicLink(row.url) : onOpenLink(row.url)) : undefined),
              `${row.label}: ${contactLineText(row)}`,
            ),
          )}
          {pill("message", "chatbubble", tr('discover.page.messageLabel'), onGetInTouch, tr('discover.page.messageLabel'))}
        </View>
      </GlamPanel>
      {contact.location ? (
        <View style={styles.glamBar}>
          <GlamSilverBar text={tr('discover.page.glamBasedIn', { place: contact.location })} />
        </View>
      ) : null}
    </View>
  );
});

/**
 * Collage (from the nikahairlab page, owner 2026-12-01): Contact and Opening
 * hours side by side under heavy caps, a fine rule between them, each in a
 * rounded tile in the page's ink. Either one fills the width when the other
 * has nothing to show.
 */
export const ProviderHoursContactPair = React.memo(function ProviderHoursContactPair({
  contact,
  openingHours,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sectionInk(palette);
  // Crossover (bbukks): outlined boxes in the accent, each title set on the
  // box's top line with the script crossing into it. Collage: ink tiles
  // under heavy caps, a fine rule between them.
  const outlined = palette.pageStyle?.heading === "crossCaps";
  const tileInk = outlined ? ink.text : palette.background;
  const boxStyle = outlined
    ? [styles.pairBox, { borderColor: accentOnSheet(palette.accent, palette.background, 3) }]
    : [styles.pairTile, { backgroundColor: ink.text }];
  const rows = contactRowsOf(contact);
  const runs = openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : [];
  const title = (section: "contact" | "hours", text: string) =>
    outlined ? (
      <View style={styles.pairBoxTitle}>
        <CrossoverTitle section={section} custom={null} ink={ink.text} accent={palette.accent} sheet={palette.background} size={17} capsBackground={palette.background} label={section === "hours" ? tr('discover.profile.openingHours') : tr('discover.page.stayInTouch')} />
      </View>
    ) : (
      <Text accessibilityRole="header" style={[styles.pairTitle, { color: ink.text }]}>{text.toUpperCase()}</Text>
    );
  const label = [styles.pairLabel, outlined && styles.pairLabelSpaced, outlined && styles.centred, { color: tileInk }];
  const value = [styles.pairValue, outlined && styles.pairValueSpaced, outlined && styles.centred, { color: tileInk }];
  const contactHalf = (
    <View style={styles.pairHalf}>
      {outlined ? null : title("contact", tr('discover.page.stayInTouch'))}
      <View style={[boxStyle, outlined && styles.pairTileCentred]}>
        {outlined ? title("contact", "") : null}
        {rows.map(row => {
          const content = (
            <>
              <Text style={label}>{row.label.toUpperCase()}</Text>
              <Text style={value} numberOfLines={linesFor(row, 2)}>{row.value}</Text>
            </>
          );
          return row.url ? (
            <TouchableOpacity
              key={row.label}
              style={styles.pairRow}
              onPress={() => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!))}
              activeOpacity={0.75}
            >
              {content}
            </TouchableOpacity>
          ) : (
            <View key={row.label} style={styles.pairRow}>{content}</View>
          );
        })}
        <TouchableOpacity style={styles.pairRow} onPress={onGetInTouch} activeOpacity={0.75}>
          <Text style={label}>{tr('discover.page.messageLabel').toUpperCase()}</Text>
          <Text style={value}>{tr('discover.page.hereInTheApp')} ›</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
  const hoursHalf = runs.length > 0 ? (
    <View style={styles.pairHalf}>
      {outlined ? null : title("hours", tr('discover.page.openHours'))}
      <View style={[boxStyle, styles.pairTileCentred]}>
        {outlined ? title("hours", "") : null}
        {runs.map(run => (
          <View key={run.label} style={styles.pairRow}>
            <Text style={[label, styles.centred]}>{run.label.toUpperCase()}</Text>
            <Text style={[value, styles.centred]}>{run.isOpen ? run.hours : tr('discover.profile.closed')}</Text>
          </View>
        ))}
      </View>
    </View>
  ) : null;
  return (
    <View style={[styles.pair, outlined && styles.pairOutlined]}>
      {contactHalf}
      {hoursHalf && !outlined ? <View style={[styles.pairRule, { backgroundColor: ink.text }]} /> : null}
      {hoursHalf}
    </View>
  );
});

/**
 * Billboard (musebylove): "Stay connected with us" at the left, their
 * cut-out three times down the right, then a dark card of their ways in two
 * across, a fine rule, and their opening hours (heroes/BillboardConnect).
 */
export const ProviderBillboardConnect = React.memo(function ProviderBillboardConnect({
  contact,
  openingHours,
  cutoutUri,
  palette,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
}: {
  contact: ContactDetails;
  openingHours: WeeklyOpeningHoursDay[] | null;
  cutoutUri: string | null | undefined;
  palette: SectionPalette;
  onOpenLink: (url: string) => void;
  onOpenPublicLink: (url: string) => void;
  onGetInTouch: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ways: BillboardConnectRow[] = [
    ...contactRowsOf(contact).map(row => ({
      key: row.kind,
      label: row.label,
      value: row.value,
      lines: linesFor(row, 2),
      onPress: row.url ? () => (row.publicLink ? onOpenPublicLink(row.url!) : onOpenLink(row.url!)) : undefined,
    })),
    { key: "message", label: tr('discover.page.messageLabel'), value: `${tr('discover.page.hereInTheApp')} ›`, onPress: onGetInTouch },
  ];
  const hours: BillboardConnectRow[] = (openingHours && openingHours.length > 0 ? groupOpeningHours(openingHours) : []).map(run => ({
    key: run.label,
    label: run.label,
    value: run.isOpen && run.hours ? run.hours : tr('discover.profile.closed'),
  }));
  return (
    <BillboardConnect
      ways={ways}
      hours={hours}
      cutoutUri={cutoutUri}
      title={ownSectionTitle(palette.sectionTitles, "contact")}
      colours={billboardColours(accentFillOf(palette), isSolidHex(palette.background) ? palette.background : BILLBOARD_PAGE)}
    />
  );
});

export const ProviderAdditionalInfoSection = React.memo(function ProviderAdditionalInfoSection({
  groups,
  qualifications,
  goodToKnow,
  howToGetThere,
  venueItems,
  palette: rawPalette,
  onOpenImage,
}: {
  groups: { label: string; chips: string[] }[];
  qualifications: string;
  goodToKnow: string;
  /** Public directions to the venue — sits beside the venue photos. */
  howToGetThere: string;
  venueItems: DbPortfolioItem[];
  palette: SectionPalette;
  onOpenImage: (images: { uri: string }[], index: number) => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Latte: the section's band of the pour, and the ink that reads on it.
  const palette = usePourPalette(rawPalette, "info");
  const venueImages = useMemo(
    () => venueItems.map(item => ({ uri: item.image_url })),
    [venueItems],
  );
  const ink = sectionInk(palette);
  // Glaze: in its own thin letters, as every other line on its page is.
  const glaze = !!palette.pageStyle?.glazePage;
  // Parlour: in the form's own serif.
  const parlour = !!palette.pageStyle?.parlourPage;
  if (groups.length === 0 && !qualifications && !goodToKnow && !howToGetThere && venueItems.length === 0) return null;
  if (palette.pageStyle?.pinstripePage) {
    // Pinstripe: a band of their colour, each line centred in italic.
    const colours = pinstripeColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#ECEAE6");
    const lines = [
      ...groups.map(group => `${group.label}: ${group.chips.join(", ")}`),
      ...(qualifications ? [`${tr('discover.profile.qualifications')}: ${qualifications}`] : []),
      ...(goodToKnow ? [goodToKnow] : []),
      ...(howToGetThere ? [`${tr('discover.profile.howToGetThere')}: ${howToGetThere}`] : []),
    ];
    return (
      <PinstripeBand
        colours={colours}
        lines={lines}
        title={<PinstripeTitle section="info" custom={ownSectionTitle(palette.sectionTitles, "info")} title={sectionLabel(palette.sectionTitles, "info")} colours={colours} onBand />}
      />
    );
  }
  return (
    <PageSection section="info" palette={palette}>
      {palette.pageStyle?.bulletinPage && groups.length > 0 ? (
        // Bulletin: each group over an outlined pill, two across.
        <BulletinFacts groups={groups} ink={ink.text} sub={ink.sub} page={isSolidHex(palette.background) ? palette.background : "#FFFFFF"} />
      ) : groups.map((group, index) => (
        <View key={group.label} style={[styles.infoBlock, index === 0 && styles.infoBlockFirst]}>
          <Text style={[styles.infoLabel, { color: ink.sub }, glaze && styles.glazeInfoLabel, parlour && styles.parlourLabel]}>{group.label}</Text>
          <View style={styles.chipRow}>
            {group.chips.map(chip => (
              <View key={chip} style={[styles.chip, { borderColor: `${palette.accent}55`, backgroundColor: `${palette.accent}18` }]}>
                <Text style={[styles.chipText, { color: ink.text }, glaze && styles.glazeInfoText, parlour && styles.parlourLine]}>{chip}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
      {qualifications ? (
        <View style={styles.infoBlock}>
          <Text style={[styles.infoLabel, { color: ink.sub }, glaze && styles.glazeInfoLabel, parlour && styles.parlourLabel]}>{tr('discover.profile.qualifications')}</Text>
          <Text style={[styles.infoText, { color: ink.text }, glaze && styles.glazeInfoText, parlour && styles.parlourWords]}>{qualifications}</Text>
        </View>
      ) : null}
      {goodToKnow ? (
        <View style={styles.infoBlock}>
          <Text style={[styles.infoLabel, { color: ink.sub }, glaze && styles.glazeInfoLabel, parlour && styles.parlourLabel]}>{tr('discover.profile.goodToKnow')}</Text>
          <Text style={[styles.infoText, { color: ink.text }, glaze && styles.glazeInfoText, parlour && styles.parlourWords]}>{goodToKnow}</Text>
        </View>
      ) : null}
      {howToGetThere ? (
        <View style={styles.infoBlock}>
          <Text style={[styles.infoLabel, { color: ink.sub }, glaze && styles.glazeInfoLabel, parlour && styles.parlourLabel]}>{tr('discover.profile.howToGetThere')}</Text>
          <Text style={[styles.infoText, { color: ink.text }, glaze && styles.glazeInfoText, parlour && styles.parlourWords]}>{howToGetThere}</Text>
        </View>
      ) : null}
      {venueItems.length > 0 ? (
        <View style={styles.infoBlock}>
          <Text style={[styles.infoLabel, { color: ink.sub }, glaze && styles.glazeInfoLabel, parlour && styles.parlourLabel]}>{tr('discover.profile.venue')}</Text>
          <FlatList
            data={venueItems}
            horizontal
            keyExtractor={item => item.id}
            showsHorizontalScrollIndicator={false}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={5}
            contentContainerStyle={styles.venueStrip}
            renderItem={({ item, index }) => (
              <TouchableOpacity onPress={() => onOpenImage(venueImages, index)} style={styles.venueTile} activeOpacity={0.9}>
                <Image
                  source={{ uri: item.image_url }}
                  style={styles.venueImage}
                  contentFit="cover"
                  transition={0}
                  recyclingKey={item.id}
                />
              </TouchableOpacity>
            )}
          />
        </View>
      ) : null}
    </PageSection>
  );
});

/** One of the provider's own sections' words: on Outline a short list
 *  (page/shortLineItems) is a two-up grid of small outlined boxes in thin
 *  capitals; anything else, and every other style, is the text as written. */
function OwnSectionText({ text, palette, ink }: { text: string; palette: SectionPalette; ink: ReturnType<typeof sectionInk> }) {
  const cards = palette.pageStyle?.billboardPage ? billboardCardItems(text) : null;
  if (cards) {
    // Billboard: a line each as white cards two across on the grey band,
    // "Payment: …" with PAYMENT on top.
    const ground = palette.pourSheet ?? palette.background;
    return <BillboardCards items={cards} colours={billboardColours(accentFillOf(palette), isSolidHex(ground) ? ground : BILLBOARD_PAGE)} />;
  }
  const items = palette.pageStyle?.shortLineBoxes ? shortLineItems(text) : null;
  if (!items) return <Text style={[styles.infoText, { color: ink.text }, palette.pageStyle?.parlourPage && styles.parlourWords]}>{text}</Text>;
  if (palette.pageStyle?.zebraPage) {
    // Zebra: outlined boxes two across, the words centred.
    return <ZebraPrep items={items} colours={zebraColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#ECEAE7")} />;
  }
  if (palette.pageStyle?.plushPage) {
    // Plush: numbered pills, one under another.
    return <PlushSteps items={items} ink={ink.text} colours={plushColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#0E0B0C")} />;
  }
  if (palette.pageStyle?.reelPage) {
    // Reel: rounded boxes outlined in their colour, two across, the words centred.
    const line = reelColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#FFFFFF").script;
    return (
      <View style={styles.shortBoxGrid}>
        {items.map((item, index) => (
          <View key={`${item}-${items.slice(0, index).filter(other => other === item).length}`} testID="short-line-box" style={[styles.reelPrepBox, { borderColor: line }]}>
            <Text style={[styles.reelPrepText, { color: ink.sub }]} numberOfLines={3}>{item}</Text>
          </View>
        ))}
      </View>
    );
  }
  if (palette.pageStyle?.bulletinPage) {
    // Bulletin: square boxes outlined in the ink, bold and plain in turn.
    return (
      <View style={styles.shortBoxGrid}>
        {items.map((item, index) => (
          <View key={`${item}-${items.slice(0, index).filter(other => other === item).length}`} testID="short-line-box" style={[styles.bulletinBox, { borderColor: ink.text }]}>
            <Text style={[styles.bulletinBoxText, bulletinBoxBold(index) ? [styles.bulletinBoxBold, { color: ink.text }] : { color: ink.sub }]} numberOfLines={3}>{item}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.shortBoxGrid}>
      {items.map((item, index) => (
        // An item can repeat, so its place among the same words keeps the key unique.
        <View key={`${item}-${items.slice(0, index).filter(other => other === item).length}`} testID="short-line-box" style={[styles.shortBox, { borderColor: withAlpha(barePageLineAccent(palette.pageStyle, palette.accent, palette.background), 0.6) }]}>
          <Text style={[styles.shortBoxText, { color: ink.text }]} numberOfLines={2}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/** The provider's own sections (Key Information, FAQs, Aftercare,
 *  Disclaimer, Custom sections), each its own section under Additional Information,
 *  in a fixed order. A Custom section is headed with the name the provider
 *  gave it. Written on Policies & Info. */
export const ProviderOwnSections = React.memo(function ProviderOwnSections({
  sections,
  palette,
  providerName,
}: {
  sections: OwnSections;
  palette: SectionPalette;
  /** For the "Written by" line under Aftercare and Disclaimer. */
  providerName: string;
}) {
  return (
    <>
      {filledOwnSections(sections).map(kind => {
        // Latte: each of these on its own band of the pour.
        const own = pourPalette(palette, kind);
        const ink = sectionInk(own);
        return kind === "custom" ? (
        // No ids to key by: the list only changes when the provider saves,
        // and then the whole profile reloads.
        (sections.custom ?? []).map((item, index) => (
          <PageSection key={`custom-${index}`} section="custom" title={item.title} palette={own}>
            <OwnSectionText text={item.body} palette={own} ink={ink} />
          </PageSection>
        ))
      ) : (
        <PageSection key={kind} section={kind} palette={own}>
          {kind === "faq" && own.pageStyle?.zebraPage ? (
            // Zebra: each question opens to its answer under fine rules.
            <ZebraQuestions items={sections.faq ?? []} colours={zebraColours(own.accent, isSolidHex(own.background) ? own.background : "#ECEAE7")} />
          ) : kind === "faq" && own.pageStyle?.linenPage ? (
            // Linen: numbered rows that open to each answer, the first open.
            <LinenFolds
              rows={(sections.faq ?? []).map((item, index) => ({ key: `${index}-${item.question}`, label: item.question, value: item.answer }))}
              colours={linenColours(own.accent, isSolidHex(own.background) ? own.background : "#FBF9F4")}
            />
          ) : kind === "faq" ? (
            (sections.faq ?? []).map((item, index) => (
              <View
                key={`${index}-${item.question}`}
                style={[styles.faqItem, index > 0 && [styles.faqItemNext, { borderTopColor: ink.separator }]]}
              >
                <Text style={[styles.faqQuestion, { color: ink.text }, own.pageStyle?.parlourPage && styles.parlourQuestion]}>{item.question}</Text>
                <Text style={[styles.infoText, { color: ink.sub }, own.pageStyle?.parlourPage && styles.parlourAnswer]}>{item.answer}</Text>
              </View>
            ))
          ) : (
            <OwnSectionText text={sections[kind] ?? ""} palette={own} ink={ink} />
          )}
          {ownSectionByline(kind, providerName) ? (
            <Text style={[styles.ownByline, { color: ink.sub }, own.pageStyle?.parlourPage && styles.parlourLabel]}>{ownSectionByline(kind, providerName)}</Text>
          ) : null}
        </PageSection>
      );
      })}
    </>
  );
});

type PortfolioTile = DbPortfolioItem & { tileHeight: number; globalIndex: number };

function tileHeight(item: DbPortfolioItem, width: number, min = 140, max = 300): number {
  const ratio = item.aspect_ratio && item.aspect_ratio > 0 ? item.aspect_ratio : 1;
  return Math.min(Math.max(width / ratio, min), max);
}

/** Pinboard's pins: three narrow columns, kept short so the board stays small. */
const PIN_COLUMNS = 3;
const PIN_GAP = 8;
const PIN_MIN_HEIGHT = 90;
const PIN_MAX_HEIGHT = 170;

export const ProviderPortfolioSection = React.memo(function ProviderPortfolioSection({
  items,
  loading = false,
  loadError = false,
  onRetry,
  palette: rawPalette,
  onOpenImage,
  interactiveImages = true,
  bookLook,
  tonal,
  glaze,
}: {
  items: DbPortfolioItem[];
  loading?: boolean;
  loadError?: boolean;
  onRetry?: (() => void) | undefined;
  palette: SectionPalette;
  onOpenImage: (images: { uri: string }[], index: number) => void;
  interactiveImages?: boolean;
  /** Maison's Book this look: the provider's bookable services' names by
   *  id, and what books one. Left out where nothing can be booked. */
  bookLook?: { names: Readonly<Record<string, string>>; onBook: (serviceId: string) => void } | undefined;
  /** Tonal's looks card: their name for its title, and their Instagram for
   *  its pill (left out when they haven't added one). */
  tonal?: { name: string; onInstagram?: (() => void) | undefined } | undefined;
  /** Glaze's moodboard: their name for its note. */
  glaze?: { name: string } | undefined;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Latte: the section's band of the pour, and the ink that reads on it.
  const palette = usePourPalette(rawPalette, "portfolio");
  const pageInk = sheetInk(palette.background);
  const pageLinkColor = accentOnSheet(palette.accent, palette.background);
  const [showAll, setShowAll] = useState(false);
  // Measured per render rather than captured at module load, so the two-column
  // maths stays right after a rotation or in split-screen.
  const { width: screenWidth } = useWindowDimensions();
  const pins = palette.pageStyle?.photoLayout === "pins";
  const columnCount = pins ? PIN_COLUMNS : 2;
  const columnGap = pins ? PIN_GAP : COLUMN_GAP;
  const inlineColumnWidth = (screenWidth - 40 - columnGap * (columnCount - 1)) / columnCount;
  const modalColumnWidth = (screenWidth - 52) / 2;
  const images = useMemo(() => items.map(item => ({ uri: item.image_url })), [items]);
  const columns = useMemo(() => {
    const result: PortfolioTile[][] = Array.from({ length: columnCount }, () => []);
    const heights: number[] = Array.from({ length: columnCount }, () => 0);
    items.slice(0, INLINE_PORTFOLIO_LIMIT).forEach((item, globalIndex) => {
      const height = pins
        ? tileHeight(item, inlineColumnWidth, PIN_MIN_HEIGHT, PIN_MAX_HEIGHT)
        : tileHeight(item, inlineColumnWidth);
      // The shortest column takes the next photo (the first, on a tie).
      const column = heights.indexOf(Math.min(...heights));
      result[column]!.push({ ...item, tileHeight: height, globalIndex });
      heights[column]! += height + columnGap;
    });
    return result;
  }, [items, inlineColumnWidth, pins, columnCount, columnGap]);

  if (loading && items.length === 0) {
    return (
      <View style={styles.portfolioSection}>
        <Text style={[styles.plainTitle, { color: pageInk.text }]}>{tr('discover.profile.portfolio')}</Text>
        <View style={styles.columns}>
          {[0, 1].map(column => (
            <View key={column} style={[styles.loadingPortfolioTile, { backgroundColor: palette.separator }]} />
          ))}
        </View>
      </View>
    );
  }

  if (items.length === 0 && loadError) {
    return (
      <View style={styles.portfolioSection}>
        <Text style={[styles.plainTitle, { color: pageInk.text }]}>{tr('discover.profile.portfolio')}</Text>
        <Text style={[styles.portfolioLoadError, { color: pageInk.sub }]}>{tr('discover.profile.portfolioFailed')}</Text>
        {onRetry ? (
          <TouchableOpacity onPress={onRetry} accessibilityRole="button" accessibilityLabel={tr('discover.profile.portfolioRetryA11y')}>
            <Text style={[styles.portfolioSeeAll, { color: pageLinkColor }]}>{tr('common.tryAgain')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }
  if (items.length === 0) return null;

  // Custom's Stamps: each photo a perforated postage stamp.
  const stamps = !!palette.pageStyle?.stampPhotos;
  // Embossed: each photo sits in a plate mark pressed into the page, like a print.
  const plate = palette.pageStyle?.plateMarkPhotos ? plateMarkEdges(palette.background) : null;
  // Calling Card: each photo a cream-bordered print pinned by an accent clip.
  const clipped = !!palette.pageStyle?.clippedPhotos;
  // Gazette: each photo square in a fine ink frame, under a newsprint dot screen.
  const halftone = !!palette.pageStyle?.halftonePhotos;

  // Novel sets each photo on a page with its caption in italic under it.
  const plates = !!palette.pageStyle?.pagePhotos;
  // Posy: three across, each with a round arched top.
  const arches = palette.pageStyle?.photoLayout === "arches";
  // Riviera: three across as white-bordered prints, each tilted a little.
  const polaroids = palette.pageStyle?.photoLayout === "polaroids";
  // Custom's Prints: two across, an even white border and a fine inner rule, tilted by hand.
  const cardPrints = palette.pageStyle?.photoLayout === "cardPrints";
  // Planner, and Custom's Paper Clips: two across with room round them, a silver paperclip on each.
  const paperClips = palette.pageStyle?.photoLayout === "paperClips";
  // Parlour: two across as plain squares with a fine edge.
  const squares = palette.pageStyle?.photoLayout === "squares";
  // Teahouse: the same, 4:5 with square corners and no edge.
  const teahouseTall = palette.pageStyle?.photoLayout === "teahouseTall";
  // Brand board: one big photo beside two small ones, then two across.
  const brandBento = palette.pageStyle?.photoLayout === "brandBento";
  // Linen: the first wide, then two across, each with its caption under it.
  const linenCaptions = palette.pageStyle?.photoLayout === "linenCaptions";
  // Its cards in the page's own colour, on the band.
  const linenCard = linenCaptions ? linenColours(palette.accent, palette.pourSheet && isSolidHex(palette.pourSheet) ? palette.pourSheet : palette.background) : null;
  // Billboard: three across as tall rounded photos, on the grey band.
  const billboardTrio = palette.pageStyle?.photoLayout === "billboardTrio";
  // Feature (Ledger): one big photo beside two small ones, then two more under them.
  const feature = palette.pageStyle?.photoLayout === "feature";
  const portfolioWall = palette.pageStyle?.photoLayout === "portfolioWall";
  // Muse: one row of tall photos that scrolls sideways, every photo in it.
  const swipe = palette.pageStyle?.photoLayout === "swipe";
  // Spotlight: a counted swipe row of big frames, each with its tag, caption and price.
  const spotlightRail = palette.pageStyle?.photoLayout === "spotlightRail";
  // Poster: two across as white-bordered prints, each held on by a strip of tape.
  const taped = palette.pageStyle?.photoLayout === "taped";
  // Capsule: four across as tall capsules at different heights, feet level.
  const capsules = palette.pageStyle?.photoLayout === "capsules";
  // Stepped: the first three photos stepping down to the right like a staircase.
  const stairs = palette.pageStyle?.photoLayout === "stairs";
  // Desktop: three across as square files, a file name under each.
  const files = palette.pageStyle?.photoLayout === "files";
  // Arc: the photos fanned along a curve, the title and See all under them.
  const arcPhotos = palette.pageStyle?.photoLayout === "arc";
  // Blur: three across, a word on each, a heart drawn over.
  const blurTiles = palette.pageStyle?.photoLayout === "blurTiles";
  // Maison: one row of tall photos; a photo tagged with a service books it.
  const maisonLooks = palette.pageStyle?.photoLayout === "maisonLooks";
  // Tonal: the looks on their own card, its title inside it.
  const tonalLooks = palette.pageStyle?.photoLayout === "tonalLooks";
  // Glaze: the looks pinned up as a moodboard on its own card, its title inside it.
  const glazeBoard = palette.pageStyle?.photoLayout === "glazeBoard";
  // Reel: every photo on a strip of film across the page that swipes.
  const reelStrip = palette.pageStyle?.photoLayout === "reelStrip";
  // Afterglow: a row that swipes, each photo on a tilted dark card.
  const tiltCards = palette.pageStyle?.photoLayout === "tiltCards";
  // Stepped: the section beside its rail, the title turned up it. Desktop: in a window.
  const framed = framesOwnSections(palette.pageStyle);
  const featureTile = (item: DbPortfolioItem, index: number, style: object) => (
    <TouchableOpacity
      key={item.id}
      activeOpacity={0.88}
      onPress={() => onOpenImage(images, index)}
      disabled={!interactiveImages}
      style={[styles.featureTile, style]}
      accessibilityRole="imagebutton"
      accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
    >
      <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
    </TouchableOpacity>
  );
  const divider = palette.pageStyle?.divider && showsDividerAbove(palette, "portfolio") ? palette.pageStyle.divider : null;
  // Rows that swipe hold every photo, but reaching the last one is a lot of
  // swiping, so they get See all too (owner, 2026-12-19).
  const swipes = swipe || spotlightRail || maisonLooks || tonalLooks || reelStrip || tiltCards;
  const inlineLimit = swipes ? SWIPE_GLANCE_LIMIT : glazeBoard ? GLAZE_BOARD_LIMIT : portfolioWall ? PORTFOLIO_WALL_LIMIT : feature ? FEATURE_PHOTO_LIMIT : capsules ? CAPSULE_PHOTO_LIMIT : stairs ? STAIR_PHOTOS.length : arcPhotos ? ARC_PHOTO_LIMIT : blurTiles ? BLUR_TILE_LIMIT : INLINE_PORTFOLIO_LIMIT;
  // Reel's, Zebra's, Billboard's, Afterglow's and Pinstripe's titles are centred across the whole row.
  const centredTitle = palette.pageStyle?.heading === "reelPair" || palette.pageStyle?.heading === "zebraScript" || palette.pageStyle?.heading === "billboardCaps" || palette.pageStyle?.heading === "afterglowPair" || palette.pageStyle?.heading === "pinstripePair";
  const seeAll = items.length > inlineLimit ? (
    <TouchableOpacity onPress={() => setShowAll(true)} hitSlop={10} accessibilityRole="button">
      <Text style={[styles.portfolioSeeAll, { color: pageLinkColor }, glazeBoard && styles.glazeInfoText]}>{tr('common.seeAll')} {items.length}</Text>
    </TouchableOpacity>
  ) : null;

  // Parlour's tall capitals need the whole row: beside the link, "Recent
  // Work" broke onto two lines on a phone (owner, 2026-12-20).
  const wholeRowTitle = palette.pageStyle?.heading === "parlourCaps";
  // Beside a centred title the link would push it off centre, so it goes under the photos.
  const seeAllUnder = (centredTitle || wholeRowTitle) && !framed && !arcPhotos && !tonalLooks && !glazeBoard;

  const openFromModal = (index: number) => {
    setShowAll(false);
    setTimeout(() => onOpenImage(images, index), 220);
  };

  return (
    <View style={[styles.portfolioSection, pourBandStyle(palette)]}>
      {divider ? <SectionDivider divider={divider} accent={palette.accent} /> : null}
      {framed || arcPhotos || tonalLooks || glazeBoard ? null : (
      <View style={styles.portfolioHeading}>
        {/* Classic's Portfolio title has always sat on the page in Bakbak, not
            inside a card, so it keeps its own Text; a page style draws its
            own heading here. */}
        {palette.pageStyle && palette.pageStyle.heading !== "plain" ? (
          <View
            testID="portfolio-styled-heading"
            // Outline's boxed title takes the row and centres in it, so it's
            // never squeezed beside "See all".
            style={[styles.portfolioStyledHeading, palette.pageStyle.heading === "tabPair" && styles.portfolioTabHeading, centredTitle && styles.portfolioReelHeading, wholeRowTitle && styles.portfolioWholeRowHeading]}
          >
            <PageSectionHeading section="portfolio" palette={palette} />
          </View>
        ) : (
          <Text style={[styles.plainTitle, { color: pageInk.text }]}>{tr('discover.profile.portfolio')}</Text>
        )}
        {seeAllUnder ? null : seeAll}
      </View>
      )}
      {(() => {
      const body = reelStrip ? (
        <ReelStrip
          photos={items.map(item => ({ id: item.id, uri: item.image_url, caption: item.caption }))}
          colours={reelColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#FFFFFF")}
          onOpen={interactiveImages ? (index) => onOpenImage(images, index) : undefined}
        />
      ) : tiltCards ? (
        <AfterglowWork
          photos={items.map(item => ({ id: item.id, uri: item.image_url, caption: item.caption }))}
          colours={afterglowColours(palette.accent, palette.background)}
          onOpen={interactiveImages ? (index) => onOpenImage(images, index) : undefined}
        />
      ) : glazeBoard ? (
        <View>
          <GlazeBoard
            name={glaze?.name ?? ""}
            title={ownSectionTitle(palette.sectionTitles, "portfolio")}
            looks={items.map(item => {
              const serviceName = item.service_id ? bookLook?.names[item.service_id] : undefined;
              const serviceId = item.service_id;
              return {
                id: item.id,
                uri: item.image_url,
                label: serviceName ?? item.caption ?? "",
                onBook: serviceName && serviceId && bookLook ? () => bookLook.onBook(serviceId) : undefined,
              };
            })}
            colours={glazeColoursOf(palette)}
            onOpen={interactiveImages ? (index) => onOpenImage(images, index) : undefined}
            bookable={!!bookLook && items.slice(0, GLAZE_BOARD_LIMIT).some(item => !!item.service_id && !!bookLook.names[item.service_id])}
          />
          {seeAll ? <View style={styles.glazeSeeAll}>{seeAll}</View> : null}
        </View>
      ) : tonalLooks ? (
        <TonalLooks
          name={tonal?.name ?? ""}
          looks={items.map(item => ({ id: item.id, uri: item.image_url, caption: item.caption ?? "" }))}
          colours={isSolidHex(palette.accent) && isSolidHex(palette.background) ? tonalColours(palette.accent, palette.background, palette.roleCard) : tonalColours("#67645E", "#FFFFFF")}
          onOpen={interactiveImages ? (index) => onOpenImage(images, index) : undefined}
          onInstagram={tonal?.onInstagram}
          onSeeAll={seeAll ? () => setShowAll(true) : undefined}
        />
      ) : maisonLooks ? (
        <MaisonLooks
          looks={items.map(item => {
            const serviceName = item.service_id ? bookLook?.names[item.service_id] : undefined;
            const serviceId = item.service_id;
            return {
              id: item.id,
              uri: item.image_url,
              title: serviceName ?? item.caption ?? "",
              onBook: serviceName && serviceId && bookLook ? () => bookLook.onBook(serviceId) : undefined,
            };
          })}
          colours={isSolidHex(palette.accent) && isSolidHex(palette.background) ? maisonColours(accentFillOf(palette), palette.background) : { button: pageInk.text, buttonInk: palette.background }}
          ink={pageInk.text}
          onOpen={interactiveImages ? (index) => onOpenImage(images, index) : undefined}
          fontKey={palette.pageStyle?.titleFontKey}
        />
      ) : blurTiles ? (
        <BlurTiles
          items={items.slice(0, BLUR_TILE_LIMIT).map(item => ({ id: item.id, uri: item.image_url, caption: item.caption ?? "" }))}
          accent={palette.accent}
          onOpen={interactiveImages ? (index) => onOpenImage(images, index) : undefined}
        />
      ) : arcPhotos ? (
        <View>
          <ArcPhotoArc
            uris={items.slice(0, ARC_PHOTO_LIMIT).map(item => item.image_url)}
            captions={items.slice(0, ARC_PHOTO_LIMIT).map(item => item.caption ?? "")}
            onOpen={interactiveImages ? (index) => onOpenImage(images, index) : undefined}
          />
          <PageSectionHeading section="portfolio" palette={palette} />
          {items.length > ARC_PHOTO_LIMIT ? (
            <TouchableOpacity
              onPress={() => setShowAll(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              style={[styles.arcSeeAll, { backgroundColor: accentFillOf(palette) }]}
            >
              <Text style={[styles.arcSeeAllText, { color: onAccentInk(accentFillOf(palette)).text }]}>{`${tr('common.seeAll')} ${items.length}`.toUpperCase()}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : portfolioWall ? (
        <View style={styles.portfolioWall}>
          {items.slice(0, PORTFOLIO_WALL_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
              style={[styles.portfolioWallTile, index === 1 && styles.portfolioWallMiddle, { backgroundColor: palette.cardBackground }]}
            >
              <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
            </TouchableOpacity>
          ))}
        </View>
      ) : files ? (
        <View style={styles.fileGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={styles.fileCell}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <View style={styles.fileRing}>
                <View style={[styles.filePhoto, { backgroundColor: palette.separator }]}>
                  <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
                </View>
              </View>
              <Text style={[styles.fileName, { color: palette.sub }]} numberOfLines={1}>{`work_${index + 1 < 10 ? "0" : ""}${index + 1}.jpg`}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : stairs ? (
        <View style={[styles.stairs, { height: STAIR_HEIGHT - (3 - Math.min(items.length, 3)) * STAIR_PHOTOS[1].top }]}>
          {items.slice(0, STAIR_PHOTOS.length).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={[styles.stairTile, STAIR_PHOTOS[index], { backgroundColor: palette.separator }]}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
            </TouchableOpacity>
          ))}
        </View>
      ) : capsules ? (
        <View style={styles.capsuleRow}>
          {items.slice(0, CAPSULE_PHOTO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={[styles.capsuleTile, { width: (screenWidth - 40 - CAPSULE_GAP * 3) / 4, aspectRatio: CAPSULE_PHOTO_SHAPES[index % CAPSULE_PHOTO_SHAPES.length], backgroundColor: palette.separator }]}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
            </TouchableOpacity>
          ))}
        </View>
      ) : taped ? (
        <View style={styles.tapedGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={[styles.tapedPrint, { transform: [{ rotate: index % 2 === 0 ? "-2.5deg" : "2deg" }] }, index % 2 === 1 && styles.tapedLower]}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <View style={styles.tapedPhoto}>
                <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
              </View>
              <View style={[styles.tapedStrip, { transform: [{ rotate: index % 2 === 0 ? "4deg" : "-5deg" }] }]} pointerEvents="none" />
            </TouchableOpacity>
          ))}
        </View>
      ) : spotlightRail ? (
        <SpotlightRail
          items={items}
          ink={pageInk.text}
          sub={pageInk.sub}
          rule={pageInk.border}
          chipGround={palette.background}
          onOpen={index => onOpenImage(images, index)}
          interactive={interactiveImages}
        />
      ) : swipe ? (
        <>
          {/* A list, not a ScrollView: the whole portfolio is in this row, so
              only the photos near the screen are drawn. */}
          <FlatList
            data={items}
            horizontal
            keyExtractor={item => item.id}
            showsHorizontalScrollIndicator={false}
            style={styles.swipeRow}
            contentContainerStyle={styles.swipeContent}
            nestedScrollEnabled
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={5}
            renderItem={({ item, index }) => (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => onOpenImage(images, index)}
                disabled={!interactiveImages}
                style={styles.swipeTile}
                accessibilityRole="imagebutton"
                accessibilityLabel={item.caption || `Portfolio photo ${index + 1} of ${items.length}`}
              >
                <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
              </TouchableOpacity>
            )}
          />
          {items.length > 2 ? <Text style={[styles.swipeHint, { color: pageInk.sub }]}>{tr('discover.profile.swipeForMore')}</Text> : null}
        </>
      ) : feature ? (
        <View style={styles.featureGrid}>
          <View style={styles.featureRow}>
            {items[0] ? featureTile(items[0], 0, items.length > 1 ? styles.featureBig : styles.featureOnly) : null}
            {items.length > 1 ? (
              <View style={styles.featureSide}>
                {items.slice(1, 3).map((item, i) => featureTile(item, i + 1, styles.featureSmall))}
              </View>
            ) : null}
          </View>
          {items.length > 3 ? (
            <View style={styles.featureRow}>
              {items.slice(3, 5).map((item, i) => featureTile(item, i + 3, styles.featureSmall))}
            </View>
          ) : null}
        </View>
      ) : billboardTrio ? (
        <View style={styles.trioGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={[styles.trioTile, index % 3 !== 2 && styles.trioGap, { backgroundColor: palette.separator }]}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
            </TouchableOpacity>
          ))}
        </View>
      ) : linenCaptions ? (
        <View style={styles.linenGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => {
            const serviceName = item.service_id ? bookLook?.names[item.service_id] : undefined;
            const title = item.caption || serviceName || "";
            const sub = item.caption && serviceName ? serviceName : "";
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.88}
                onPress={() => onOpenImage(images, index)}
                disabled={!interactiveImages}
                style={[styles.linenTile, index === 0 && styles.linenTileWide, { backgroundColor: linenCard?.ground }]}
                accessibilityRole="imagebutton"
                accessibilityLabel={title || `Portfolio photo ${index + 1}`}
              >
                <View style={index === 0 ? styles.linenPhotoWide : styles.linenPhoto}>
                  <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
                </View>
                {title ? (
                  <View style={styles.linenCaption}>
                    <Text style={[styles.linenCaptionTitle, { color: linenCard?.ink }]} numberOfLines={2}>{title}</Text>
                    {sub ? <Text style={[styles.linenCaptionSub, { color: linenCard?.soft }]} numberOfLines={1}>{sub}</Text> : null}
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : brandBento ? (
        <BrandBoardPhotos
          photos={items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => ({ key: item.id, uri: item.image_url, label: item.caption || `Portfolio photo ${index + 1}` }))}
          onOpen={index => onOpenImage(images, index)}
          disabled={!interactiveImages}
        />
      ) : squares || teahouseTall ? (
        <View style={styles.squareGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={[styles.squareTile, { backgroundColor: palette.separator, borderColor: pageInk.separator }, teahouseTall && styles.teahouseTallTile]}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
            </TouchableOpacity>
          ))}
        </View>
      ) : paperClips ? (
        <View style={styles.paperClipGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={styles.paperClipTile}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <View style={[styles.paperClipPhoto, { backgroundColor: palette.separator }]}>
                <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
              </View>
              <PaperClip width={PAPER_CLIP_WIDTH} style={styles.paperClip} />
            </TouchableOpacity>
          ))}
        </View>
      ) : cardPrints ? (
        <View style={styles.printGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={[styles.print, { transform: [{ rotate: PRINT_TILTS[index % PRINT_TILTS.length]! }] }]}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <View style={styles.printPhoto}>
                <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
              </View>
              <View pointerEvents="none" style={styles.printRule} />
            </TouchableOpacity>
          ))}
        </View>
      ) : polaroids ? (
        <View style={styles.polaroidGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={[styles.polaroid, { transform: [{ rotate: POLAROID_TILTS[index % POLAROID_TILTS.length]! }] }, index % 3 === 1 && styles.polaroidRaised]}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <View style={styles.polaroidPhoto}>
                <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : arches ? (
        <View style={styles.archGrid}>
          {items.slice(0, INLINE_PORTFOLIO_LIMIT).map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => onOpenImage(images, index)}
              disabled={!interactiveImages}
              style={styles.archTile}
              accessibilityRole="imagebutton"
              accessibilityLabel={item.caption || `Portfolio photo ${index + 1}`}
            >
              <Image source={{ uri: item.image_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={item.id} />
            </TouchableOpacity>
          ))}
        </View>
      ) : (
      <View style={[styles.columns, clipped && styles.clippedColumns, pins && styles.pinColumns]}>
        {columns.map((column, columnIndex) => (
          <View key={columnIndex} style={[styles.column, clipped && styles.clippedColumn, pins && styles.pinColumn]}>
            {column.map((item, rowIndex) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.88}
                onPress={() => onOpenImage(images, item.globalIndex)}
                disabled={!interactiveImages}
                style={
                  stamps
                    ? [
                        styles.stampTile,
                        // The dotted border in the page's own colour reads as the perforations.
                        { borderColor: palette.background, transform: [{ rotate: item.globalIndex % 2 === 0 ? "-1.5deg" : "1.5deg" }] },
                      ]
                    : plate
                      ? [styles.plateTile, plate]
                      : halftone
                        ? [styles.halftoneTile, { borderColor: pageInk.text }]
                      : plates
                        ? [styles.bookPlateTile, { backgroundColor: palette.cardBackground }]
                      : clipped
                        ? [
                            styles.clippedPrint,
                            // A slight, alternating tilt, as if pinned by hand.
                            { transform: [{ rotate: (columnIndex + rowIndex) % 2 === 0 ? "-1.5deg" : "1.5deg" }] },
                          ]
                        : pins
                          ? [styles.pinTile, { backgroundColor: palette.cardBackground }]
                        : palette.pageStyle?.roundedPhotos
                          ? [styles.portfolioTile, styles.roundedTile]
                          : styles.portfolioTile
                }
              >
                <Image
                  source={{ uri: item.image_url }}
                  style={{ width: "100%", height: item.tileHeight }}
                  contentFit="cover"
                  transition={0}
                  recyclingKey={item.id}
                />
                {halftone ? <HalftoneScreen /> : null}
                {plates ? (
                  item.caption ? (
                    <Text style={[styles.plateCaption, { color: palette.sub }]} numberOfLines={2}>{item.caption}</Text>
                  ) : null
                ) : pins && item.caption ? (
                  <Text style={[styles.pinCaption, { color: palette.text }]} numberOfLines={2}>{item.caption}</Text>
                ) : item.caption ? (
                  <View style={[styles.captionWrap, clipped && styles.clippedCaption]}>
                    <Text style={styles.caption} numberOfLines={1}>{item.caption}</Text>
                  </View>
                ) : null}
                {clipped ? <BulldogClip width={40} colour={palette.accent} style={styles.clippedClip} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>
      );
      return framed ? (
        <SectionFrame section="portfolio" palette={palette} headingRight={seeAll}>{body}</SectionFrame>
      ) : body;
      })()}
      {seeAllUnder && seeAll ? <View style={styles.seeAllUnder}>{seeAll}</View> : null}

      <Modal visible={showAll} animationType="slide" onRequestClose={() => setShowAll(false)}>
        {/* Own provider on a phone (a Modal is its own native surface); the page's own on the web. See ModalSafeAreaProvider. */}
        <ModalSafeAreaProvider>
        <WindowControlsInsetProvider>
        <SafeAreaView style={[styles.modal, { backgroundColor: palette.background }]}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={[styles.modalTitle, { color: pageInk.text }]}>{tr('discover.profile.portfolio')}</Text>
              <Text style={[styles.modalSubtitle, { color: pageInk.sub }]}>{items.length} photos</Text>
            </View>
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: palette.cardBackground }]}
              onPress={() => setShowAll(false)}
              accessibilityLabel={tr('discover.profile.closePortfolioA11y')}
            >
              <Ionicons name="close" size={22} color={palette.text} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={items}
            numColumns={2}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.modalGrid}
            columnWrapperStyle={styles.modalRow}
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            updateCellsBatchingPeriod={40}
            windowSize={5}
            removeClippedSubviews={Platform.OS === "android"}
            renderItem={({ item, index }) => (
              <TouchableOpacity
                style={[styles.modalTile, { width: modalColumnWidth }]}
                activeOpacity={0.88}
                onPress={() => openFromModal(index)}
                disabled={!interactiveImages}
              >
                <Image
                  source={{ uri: item.image_url }}
                  style={{ width: modalColumnWidth, height: tileHeight(item, modalColumnWidth) }}
                  contentFit="cover"
                  transition={0}
                  recyclingKey={item.id}
                />
                {item.caption ? (
                  <View style={styles.captionWrap}>
                    <Text style={styles.caption} numberOfLines={1}>{item.caption}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
        </WindowControlsInsetProvider>
        </ModalSafeAreaProvider>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  // Outline: a short list as small outlined boxes, two across.
  shortBoxGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  shortBox: { width: "48.5%", borderWidth: 1, paddingVertical: 6, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
  reelPrepBox: { width: "48.5%", borderWidth: 1.5, borderRadius: 8, paddingVertical: 11, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  reelPrepText: { fontFamily: "Montserrat-Medium", fontSize: 11, lineHeight: 16, textAlign: "center" },
  shortBoxText: { fontFamily: "Jost-Light", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", textAlign: "center" },
  plainSection: { marginTop: 20, marginBottom: 20 },
  plainTitle: { fontFamily: "BakbakOne-Regular", fontSize: 20, marginBottom: 15 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontFamily: "Jura-VariableFont_wght", fontWeight: "700", fontSize: 12 },
  square: { borderRadius: 0 },
  cardTitle: { fontFamily: "BakbakOne-Regular", fontSize: 20, marginBottom: 16 },
  bodyText: { fontFamily: "Jura-VariableFont_wght", fontSize: 12, lineHeight: 18, marginTop: 7 },
  review: { marginBottom: 15, paddingBottom: 15, borderBottomWidth: StyleSheet.hairlineWidth },
  reviewHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  reviewer: { fontFamily: "BakbakOne-Regular", fontSize: 12 },
  chatName: { fontFamily: "Montserrat-ExtraBold", fontSize: 12 },
  stars: { flexDirection: "row", gap: 1 },
  reviewDate: { fontFamily: "Jura-VariableFont_wght", fontWeight: "700", fontSize: 10, marginLeft: "auto" },
  textButton: { alignItems: "center", paddingTop: 4, paddingBottom: 2 },
  textButtonLabel: { fontFamily: "Jura-VariableFont_wght", fontWeight: "700", fontSize: 12 },
  hoursRow: {
    minHeight: 42,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  lastRow: { borderBottomWidth: 0 },
  // Glam: panels of the accent, dark pills, a silver bar.
  glamWrap: { marginBottom: 26 },
  glamGap: { height: 18 },
  glamHours: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  glamHoursSide: { flex: 1, alignItems: "center" },
  glamHoursRule: { width: 1.5, borderRadius: 1 },
  glamHoursText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11, lineHeight: 16.5, textAlign: "center" },
  glamPills: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", rowGap: 10, columnGap: 8, paddingVertical: 2 },
  glamCell: { width: "48%", alignItems: "center", gap: 4 },
  glamPill: { alignSelf: "stretch", borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10, alignItems: "center" },
  glamPillText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 10, letterSpacing: 0.4 },
  glamBar: { marginTop: 26 },
  parlourDuo: { flexDirection: "row", gap: 16, marginBottom: 26 },
  parlourColumn: { flex: 1, minWidth: 0, gap: 6 },
  parlourLine: { fontFamily: PARLOUR_BODY, fontSize: 14, lineHeight: 21 },
  parlourDays: { fontFamily: PARLOUR_ITALIC },
  parlourWords: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 16, lineHeight: 24 },
  parlourQuestion: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 18, lineHeight: 26 },
  parlourAnswer: { fontFamily: PARLOUR_ITALIC, fontWeight: "400", fontSize: 16, lineHeight: 24 },
  parlourLabel: { fontFamily: PARLOUR_ITALIC, fontWeight: "400", fontSize: 14, lineHeight: 20, textTransform: "none", letterSpacing: 0 },
  // Parlour: alignItems must not be the default stretch, or every photo draws
  // flat on a phone and the portfolio vanishes (see archGrid below).
  // flex-start: with the default stretch a phone draws the tiles about 2pt
  // tall and the photos vanish (owner, 2026-12-22: "I can't see my work").
  trioGrid: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", rowGap: 8 },
  trioTile: { width: "32%", aspectRatio: 0.59, borderRadius: 14, overflow: "hidden" },
  trioGap: { marginRight: "2%" },
  linenGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", rowGap: 12 },
  linenTile: { width: "48.4%", borderRadius: 22, overflow: "hidden" },
  linenTileWide: { width: "100%" },
  linenPhoto: { width: "100%", aspectRatio: 1 },
  linenPhotoWide: { width: "100%", aspectRatio: 1.3 },
  linenCaption: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14, gap: 2 },
  linenCaptionTitle: { fontFamily: LINEN_SANS_MEDIUM, fontWeight: "400", fontSize: 15, lineHeight: 20 },
  linenCaptionSub: { fontFamily: LINEN_SANS, fontWeight: "400", fontSize: 13, lineHeight: 18 },
  teahouseFoot: { borderTopWidth: 1, paddingTop: 22, marginTop: 4, marginBottom: 8 },
  teahouseCard: { flexDirection: "row", alignItems: "flex-start", gap: 16, paddingVertical: 20, paddingHorizontal: 18 },
  teahouseColumn: { flex: 1, minWidth: 0, gap: 6 },
  teahouseLine: { fontFamily: TEAHOUSE_BODY, fontWeight: "400", fontSize: 13, lineHeight: 20 },
  linenDuo: { flexDirection: "row", gap: 18, marginTop: 8, marginBottom: 30 },
  boardDuo: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginHorizontal: -4, marginBottom: 12, paddingHorizontal: 18, paddingVertical: 18, borderRadius: BOARD_RADIUS, borderWidth: StyleSheet.hairlineWidth },
  boardColumn: { flex: 1, minWidth: 0, gap: 6 },
  boardLine: { fontFamily: BOARD_SANS, fontWeight: "400", fontSize: 13, lineHeight: 20 },
  linenColumn: { flex: 1, minWidth: 0, gap: 4 },
  linenLine: { fontFamily: LINEN_SANS, fontWeight: "400", fontSize: 15, lineHeight: 26 },
  squareGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", rowGap: 8 },
  squareTile: { width: "48.8%", aspectRatio: 1, borderWidth: 1 },
  teahouseTallTile: { aspectRatio: 4 / 5, borderWidth: 0 },
  zineDuo: { flexDirection: "row", gap: 18 },
  zineColumn: { flex: 1, minWidth: 0, gap: 4 },
  zineLine: { fontFamily: "Jost-Regular", fontSize: 13, lineHeight: 19, color: ZINE_PAPER_INK },
  zineDays: { fontFamily: "Jost-Medium" },
  pinstripeDuo: { flexDirection: "row", gap: 8, marginTop: 6, marginBottom: 34 },
  pinstripeLine: { fontFamily: "Jost-Regular", fontSize: 12.5, lineHeight: 19, textAlign: "center" },
  pinstripeDays: { fontFamily: "Jost-Medium" },
  afterglowDuo: { flexDirection: "row", gap: 20, marginTop: 12, marginBottom: 34 },
  afterglowColumn: { flex: 1, minWidth: 0, alignItems: "center", gap: 6 },
  afterglowLine: { fontFamily: "Jost-Regular", fontSize: 14, lineHeight: 21, textAlign: "center" },
  afterglowDays: { fontFamily: "Jost-Medium" },
  zebraDuo: { flexDirection: "row", gap: 10, marginBottom: 34 },
  zebraBox: { flex: 1, borderWidth: 1, borderRadius: 6, paddingVertical: 14, paddingHorizontal: 12 },
  zebraBoxTitle: { fontFamily: "Archivo-ExtraBold", fontSize: 15, lineHeight: 19, letterSpacing: -0.2, marginBottom: 10 },
  zebraBoxSubtitle: { marginTop: 14, marginBottom: 4, fontFamily: "Archivo-ExtraBold", fontSize: 13, lineHeight: 17 },
  zebraWays: { gap: 8 },
  zebraWay: { flexDirection: "row", alignItems: "center", gap: 6 },
  zebraDot: { width: 6, height: 6, borderRadius: 3 },
  zebraWayText: { flexShrink: 1, fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 14 },
  zebraArea: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 15 },
  afterDarkDuo: { flexDirection: "row", marginBottom: 34 },
  afterDarkHours: { flex: 1, paddingRight: 12, borderRightWidth: 1 },
  afterDarkContact: { flex: 1, paddingLeft: 14 },
  afterDarkContactAlone: { paddingLeft: 0 },
  afterDarkRun: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, marginBottom: 10 },
  afterDarkSmall: { fontFamily: "Jost-Regular", fontSize: 9, lineHeight: 13, letterSpacing: 1 },
  afterDarkDays: { flexShrink: 1 },
  afterDarkClosed: { paddingHorizontal: 8, paddingVertical: 3 },
  afterDarkClosedText: { fontFamily: "Jost-Medium" },
  afterDarkWays: { gap: 8 },
  afterDarkWay: { fontFamily: "Jost-Regular", fontSize: 9, lineHeight: 14, letterSpacing: 1 },
  plushDuo: { flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 20, marginBottom: 34 },
  plushHours: { flex: 1, paddingRight: 14, borderRightWidth: 1, alignItems: "center" },
  plushContact: { flex: 1, paddingLeft: 16 },
  plushColumnTitle: { fontFamily: "Jost-Regular", fontSize: 15, lineHeight: 20, letterSpacing: 0.6, marginBottom: 12, textAlign: "center" },
  plushRun: { alignItems: "center", marginBottom: 10 },
  plushTime: { fontFamily: "Jost-Regular", fontSize: 12.5, lineHeight: 16, textAlign: "center" },
  plushDays: { marginTop: 3, fontFamily: "Jost-Regular", fontSize: 9, lineHeight: 12, letterSpacing: 1.2, textAlign: "center" },
  plushWays: { gap: 10 },
  plushWay: { flexDirection: "row", alignItems: "center", gap: 8 },
  plushWayIcon: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  plushWayText: { flexShrink: 1, fontFamily: "Jost-Regular", fontSize: 11, lineHeight: 15 },
  reelDuo: { flexDirection: "row", gap: 10, marginBottom: 34 },
  reelHoursRun: { alignItems: "center", marginTop: 8 },
  reelHoursDays: { fontFamily: "Montserrat-ExtraBold", fontSize: 9.5, letterSpacing: 0.9, textAlign: "center" },
  reelHoursTime: { fontFamily: "Montserrat-Medium", fontSize: 11, marginTop: 3, textAlign: "center" },
  reelWays: { gap: 9, marginTop: 4 },
  bulletinSection: { marginBottom: 30 },
  blushSection: { marginBottom: 30 },
  blushPair: { flexDirection: "row", justifyContent: "center", alignItems: "stretch", gap: 12 },
  blushTitles: { alignItems: "flex-end" },
  blushCell: { width: "47%" },
  blushLine: { fontFamily: "Montserrat-Medium", fontSize: 11, lineHeight: 17, letterSpacing: 0.4, textAlign: "center" },
  bulletinDuo: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  bulletinTitles: { alignItems: "flex-end" },
  bulletinTitleCell: { flex: 1 },
  bulletinBox: { width: "48.8%", minHeight: 56, borderWidth: 1.4, paddingVertical: 10, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  bulletinBoxText: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 14, textAlign: "center" },
  bulletinBoxBold: { fontFamily: "Montserrat-ExtraBold" },
  cocoaDuo: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  // Statement: each line beside an icon in a solid circle of the ink.
  statementDot: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  statementHours: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 16 },
  statementLines: { flex: 1, minWidth: 0, gap: 2 },
  statementText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 13, lineHeight: 18 },
  statementGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  statementCell: { width: "50%", flexDirection: "row", alignItems: "center", gap: 10, paddingRight: 8 },
  statementCellText: { flex: 1, minWidth: 0 },
  blurContact: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
  blurContactLines: { flexShrink: 1, gap: 6 },
  blurContactLine: { fontFamily: "Montserrat-ExtraBold", fontSize: 16, lineHeight: 22 },
  blurContactScribble: { marginRight: 8, marginBottom: 2 },
  glazeSeeAll: { alignSelf: "flex-end", marginTop: 10, marginRight: 4 },
  arcSeeAll: { alignSelf: "center", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6, marginTop: -2 },
  arcSeeAllText: { fontFamily: "Montserrat-Medium", fontSize: 11, letterSpacing: 0.4 },
  hazeDot: { width: 24, height: 24, borderRadius: 12 },
  hazeText: { fontSize: 10.5, lineHeight: 15, letterSpacing: 0.9 },
  compactHoursRow: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 2 },
  hoursLabel: { fontFamily: "Jura-VariableFont_wght", fontWeight: "700", fontSize: 12 },
  // Velvet: a pill of brushed metal, the words in spaced caps.
  metalRow: {
    minHeight: 38, borderRadius: 999, borderWidth: 1.2, overflow: "hidden", marginBottom: 8,
    paddingHorizontal: 16, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12,
  },
  metalLabel: { fontFamily: "Montserrat-Medium", fontSize: 10.5, letterSpacing: 1.4, textTransform: "uppercase" },
  metalToday: { textDecorationLine: "underline" },
  metalValue: { fontFamily: "Montserrat-Medium", fontSize: 10.5, letterSpacing: 1, textTransform: "uppercase" },
  metalValueRight: { flex: 1, textAlign: "right" },
  hoursValue: { fontFamily: "Jura-VariableFont_wght", fontSize: 12 },
  contactRow: {
    minHeight: 46,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  contactValue: { flex: 1, textAlign: "right", fontFamily: "Jura-VariableFont_wght", fontWeight: "700", fontSize: 12 },
  pair: { flexDirection: "row", alignItems: "stretch", gap: 14, marginBottom: 30 },
  pairHalf: { flex: 1, minWidth: 0 },
  // Heavy wide caps, stacked on as many lines as the words need, like nikahairlab's.
  pairTitle: { fontFamily: "Archivo-ExtraBold", fontSize: 22, lineHeight: 23, letterSpacing: -0.2, minHeight: 70 },
  pairRule: { width: 1.5 },
  pairTile: { borderRadius: 11, paddingVertical: 12, paddingHorizontal: 11, gap: 9, marginTop: 12 },
  pairTileCentred: { alignItems: "center" },
  pairRow: { gap: 1 },
  pairLabel: { fontFamily: "Archivo-ExtraBold", fontSize: 9, lineHeight: 12, letterSpacing: 0.2 },
  pairValue: { fontSize: 11.5, lineHeight: 15 },
  centred: { textAlign: "center" },
  // Crossover: the boxes sit a little lower so the titles on their top lines have room.
  pairOutlined: { gap: 10, marginTop: 30 },
  pairBox: { flex: 1, borderWidth: 2, paddingTop: 0, paddingBottom: 16, paddingHorizontal: 8, gap: 10 },
  // Up over the box's top line, so it breaks round the caps.
  pairBoxTitle: { marginTop: -16, alignSelf: "stretch", alignItems: "center", marginBottom: -6 },
  pairLabelSpaced: { fontFamily: "Montserrat-ExtraBold", letterSpacing: 1.6 },
  pairValueSpaced: { fontFamily: "Montserrat-Medium", fontSize: 10.5, letterSpacing: 1 },
  contactButton: { minHeight: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", marginTop: 18 },
  // Its colour is the ink that reads on the accent (a pale accent got white words).
  contactButtonText: { fontFamily: "BakbakOne-Regular", fontSize: 13 },
  infoBlock: { marginTop: 16 },
  infoBlockFirst: { marginTop: 0 },
  infoLabel: { fontFamily: "Jura-VariableFont_wght", fontWeight: "800", fontSize: 11, marginBottom: 7, textTransform: "uppercase", letterSpacing: 0.5 },
  glazeInfoLabel: { fontFamily: GLAZE_REGULAR, fontWeight: "400", fontSize: 12, lineHeight: 18, letterSpacing: 0.6, marginBottom: 6 },
  glazeInfoText: { fontFamily: GLAZE_REGULAR, fontWeight: "400", fontSize: 13.5, lineHeight: 20 },
  infoText: { fontFamily: "Jura-VariableFont_wght", fontSize: 13, lineHeight: 19 },
  ownByline: { fontFamily: "Jura-VariableFont_wght", fontSize: 12, fontWeight: "600", marginTop: 10 },
  faqItem: { paddingVertical: 2 },
  faqItemNext: { marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  faqQuestion: { fontFamily: "Jura-VariableFont_wght", fontWeight: "800", fontSize: 13, lineHeight: 19, marginBottom: 4 },
  venueStrip: { gap: 10, paddingRight: 8 },
  venueTile: { width: 150, height: 105, borderRadius: 14, overflow: "hidden" },
  venueImage: { width: "100%", height: "100%" },
  portfolioSection: { marginTop: 20, marginBottom: 20 },
  // Desktop: square files in a white ring and a dark one, a file name under each.
  fileGrid: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 14 },
  fileCell: { width: "29%", flexGrow: 1, maxWidth: "31%", alignItems: "center" },
  fileRing: { alignSelf: "stretch", borderRadius: 7, borderWidth: 1.5, borderColor: "#2B2F36", padding: 2, backgroundColor: "#FFFFFF" },
  filePhoto: { width: "100%", aspectRatio: 1, borderRadius: 5, overflow: "hidden" },
  fileName: { marginTop: 6, fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 10 },
  // Stepped: each photo a step down and to the right of the one before.
  stairs: { position: "relative" },
  stairTile: { position: "absolute", width: STAIR_PHOTO_WIDTH, height: STAIR_PHOTO_HEIGHT, borderRadius: 4, overflow: "hidden", shadowColor: "#000000", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  loadingSection: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 18, gap: 10, minHeight: 118 },
  loadingLine: { height: 12, borderRadius: 6, width: "100%" },
  loadingLineShort: { width: "68%" },
  portfolioHeading: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  portfolioStyledHeading: { flexShrink: 1, paddingTop: 16 },
  // Outline: a small gap between the boxed title and the photos (owner, 2026-12-08).
  portfolioTabHeading: { flexGrow: 1, marginBottom: 12 },
  // Reel and Zebra: centred like their other titles, with See all under the photos instead of beside.
  portfolioReelHeading: { flexGrow: 1 },
  portfolioWholeRowHeading: { flexGrow: 1, paddingTop: 0 },
  portfolioSeeAll: { fontFamily: "Jura-VariableFont_wght", fontWeight: "800", fontSize: 12 },
  // The space under it keeps it tappable: the next section's script title
  // (Reel's About) has a tall line box that reaches up over this one.
  seeAllUnder: { alignItems: "center", marginTop: 14, marginBottom: 18 },
  portfolioLoadError: { fontFamily: "Jura-VariableFont_wght", fontSize: 13, marginTop: 10, marginBottom: 8 },
  columns: { flexDirection: "row", gap: COLUMN_GAP },
  // Posy: three arched photos to a row. A corner radius past half the side is
  // drawn at half, so 999 gives a full round top whatever the tile's width.
  // Muse: the row runs to the sheet's right edge, so the next photo peeks in.
  swipeRow: { marginRight: -20 },
  swipeContent: { gap: 8, paddingRight: 20 },
  swipeTile: { width: 140, height: 188, borderRadius: 12, overflow: "hidden", backgroundColor: "rgba(0,0,0,0.06)" },
  swipeHint: { fontSize: 11, marginTop: 8, textAlign: "center" },
  // Feature (Ledger): a big photo two rows tall, then square-ish small ones beside and under it.
  featureGrid: { gap: 6 },
  featureRow: { flexDirection: "row", gap: 6 },
  featureSide: { flex: 1, gap: 6 },
  featureTile: { overflow: "hidden", borderRadius: 2, backgroundColor: "rgba(0,0,0,0.06)" },
  featureBig: { flex: 1, height: 236 },
  featureOnly: { flex: 1, height: 300 },
  featureSmall: { flex: 1, height: 115 },
  // Custom's Paper Clips: the space round each photo is the look, so the
  // clips have the gap above their photo to stand in.
  paperClipGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around", rowGap: 18 },
  paperClipTile: { width: CLIP_PHOTO_SHARE, paddingTop: PAPER_CLIP_ABOVE },
  paperClipPhoto: { width: "100%", aspectRatio: 0.95, overflow: "hidden" },
  paperClip: { position: "absolute", top: 0, right: "9%" },
  portfolioWall: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 8 },
  portfolioWallTile: { flex: 1, height: 164, borderRadius: 10, overflow: "hidden" },
  portfolioWallMiddle: { height: 204 },
  // Riviera: white prints with a deep bottom border, a soft shadow under each.
  printGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 18, paddingVertical: 8, paddingHorizontal: 4 },
  print: {
    width: "47%", backgroundColor: "#FFFFFF", padding: 8,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 10, elevation: 3,
  },
  printPhoto: { width: "100%", aspectRatio: 0.8, overflow: "hidden", backgroundColor: "#EEEEEE" },
  // A fine rule between the white border and the photo, like a printed card's frame.
  printRule: { position: "absolute", top: 4, left: 4, right: 4, bottom: 4, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: "rgba(0,0,0,0.22)" },
  polaroidGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 14, paddingVertical: 6 },
  polaroid: {
    width: "31%", backgroundColor: "#FFFFFF", padding: 5, paddingBottom: 20,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 8, elevation: 3,
  },
  polaroidRaised: { marginTop: -6 },
  polaroidPhoto: { width: "100%", aspectRatio: 0.88, overflow: "hidden", backgroundColor: "#EEEEEE" },
  capsuleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", columnGap: CAPSULE_GAP, rowGap: 10 },
  capsuleTile: { borderRadius: 999, overflow: "hidden" },
  // Retreat and Storefront: three arched photos to a row. alignItems must not
  // be the default stretch: on a phone (Yoga) a stretched tile takes its
  // height from the row, which starts at 0, instead of from its aspectRatio,
  // so every photo drew 0pt tall and the portfolio vanished. The browser
  // sizes it either way, which is why it only showed on the device.
  archGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", rowGap: 10 },
  tapedGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 22, paddingTop: 12, paddingBottom: 8, paddingHorizontal: 4 },
  tapedPrint: { width: "46%", padding: 6, paddingBottom: 18, backgroundColor: "#FFFDF9", shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  tapedLower: { marginTop: 14 },
  tapedPhoto: { width: "100%", aspectRatio: 0.86, overflow: "hidden", backgroundColor: "#EEEEEE" },
  tapedStrip: { position: "absolute", top: -9, alignSelf: "center", width: 56, height: 18, backgroundColor: "rgba(238,232,220,0.85)" },
  archTile: { width: "31.5%", aspectRatio: 0.68, overflow: "hidden", borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },
  column: { flex: 1, gap: COLUMN_GAP },
  portfolioTile: { borderRadius: 18, overflow: "hidden", backgroundColor: "rgba(127,127,127,0.08)" },
  pinColumns: { gap: PIN_GAP },
  pinColumn: { gap: PIN_GAP },
  pinTile: {
    borderRadius: 14, overflow: "hidden",
    shadowColor: "#26201E", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 8, elevation: 2,
  },
  pinCaption: { fontFamily: "HankenGrotesk-Medium", fontSize: 11, lineHeight: 15, paddingHorizontal: 8, paddingVertical: 7 },
  // Lounge, Soft Focus and Bow: rounder, softer photos.
  roundedTile: { borderRadius: 24 },
  halftoneTile: { borderRadius: 0, borderWidth: 1, padding: 3, overflow: "hidden" },
  bookPlateTile: { borderRadius: 2, padding: 5, paddingBottom: 0 },
  plateCaption: { fontFamily: "IMFellEnglish-Italic", fontSize: 13, lineHeight: 18, paddingVertical: 6, textAlign: "center" },
  // Calling Card: room above each row for the clips, and the print's cream border.
  clippedColumns: { paddingTop: 14 },
  clippedColumn: { gap: COLUMN_GAP + 18 },
  clippedPrint: {
    backgroundColor: CALLING_CARD_PAPER,
    padding: 6,
    paddingBottom: 18,
    borderRadius: 1,
    shadowColor: "#14040A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  clippedCaption: { left: 6, right: 6, bottom: 18 },
  clippedClip: { position: "absolute", top: -14, alignSelf: "center" },
  stampTile: {
    padding: 6, borderWidth: 4, borderStyle: "dotted", backgroundColor: "#FBF6EE",
    shadowColor: "#26201E", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.14, shadowRadius: 6, elevation: 2,
  },
  plateTile: { padding: 7, borderWidth: 1.5, borderRadius: 1, overflow: "hidden" },
  loadingPortfolioTile: { flex: 1, height: 170, borderRadius: 18 },
  captionWrap: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 10, paddingTop: 14, paddingBottom: 8,
    backgroundColor: "rgba(0,0,0,0.32)",
  },
  caption: { fontFamily: "Jura-VariableFont_wght", fontWeight: "700", fontSize: 11, color: "#fff" },
  modal: { flex: 1 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 20 },
  modalTitle: { fontFamily: "BakbakOne-Regular", fontSize: 24 },
  modalSubtitle: { fontFamily: "Jura-VariableFont_wght", fontSize: 12, marginTop: 2 },
  closeButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  modalGrid: { paddingHorizontal: 20, paddingBottom: 40 },
  modalRow: { gap: COLUMN_GAP, marginBottom: COLUMN_GAP },
  modalTile: { borderRadius: 16, overflow: "hidden", backgroundColor: "rgba(127,127,127,0.08)" },
});
