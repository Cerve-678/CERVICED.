// src/features/providers/page/ProviderPageHoursContact.tsx
//
// The hours and the ways in at a page's foot, in each style's own form. One
// place for both the profile (ProviderPageSheet) and Branding's Preview
// (ProfileStylePreview), so the Preview can't drift from the page here.

import React from "react";
import { StyleSheet, View } from "react-native";
import type { PageStyle } from "../../../constants/pageStyles";
import type { WeeklyOpeningHoursDay } from "../../../services/AvailabilityService";
import { BlurScribble } from "../heroes/BlurHero";
import {
  ProviderContactSection,
  ProviderHoursContactPair,
  ProviderBillboardConnect,
  ProviderIconHoursContact,
  ProviderGlamHoursContact,
  ProviderBlushHoursContact,
  ProviderMosaicHoursContact,
  ProviderCocoaHoursContact,
  ProviderBulletinHoursContact,
  ProviderPlushHoursContact,
  ProviderAfterDarkHoursContact,
  ProviderZebraHoursContact,
  ProviderAfterglowHoursContact,
  ProviderParlourHoursContact,
  ProviderLinenHoursContact,
  ProviderSalonFoot,
  ProviderTeahouseHoursContact,
  ProviderBrandBoardHoursContact,
  ProviderPinstripeHoursContact,
  ProviderZineHoursContact,
  ProviderReelHoursContact,
  ProviderBlurContact,
  ProviderMaisonFoot,
  ProviderTonalFoot,
  ProviderGlazeFoot,
  ProviderOpeningHoursSection,
} from "../ProviderProfileSections";

type ContactProps = React.ComponentProps<typeof ProviderContactSection>;

export interface ProviderPageHoursContactProps {
  pageStyle: PageStyle;
  name: string;
  /** Their area ("Walthamstow"), for Salon's Find me, which never shows the address. */
  area: string;
  contact: ContactProps["contact"];
  openingHours: WeeklyOpeningHoursDay[] | null;
  openingHoursLoading: boolean;
  /** Billboard's cut-out beside "Stay connected with us". */
  cutoutUri: string | null | undefined;
  palette: ContactProps["palette"];
  /** Blur's scribble, in the sheet's ink. */
  scribbleInk: string;
  onOpenLink: ContactProps["onOpenLink"];
  onOpenPublicLink: ContactProps["onOpenPublicLink"];
  onGetInTouch: () => void;
  /** Salon's Book across its foot: jumps to the services. Left out on a
   *  link-only page, and then there's no button. */
  onBookNow?: (() => void) | undefined;
}

export function ProviderPageHoursContact({
  pageStyle,
  name,
  area,
  contact,
  openingHours,
  openingHoursLoading,
  cutoutUri,
  palette: orderedPalette,
  scribbleInk,
  onOpenLink,
  onOpenPublicLink,
  onGetInTouch,
  onBookNow,
}: ProviderPageHoursContactProps) {
  const shownHours = openingHoursLoading ? null : openingHours;
  return pageStyle.reelPage ? (
    // Reel: the hours and the ways in, each in a box outlined in their colour.
    <ProviderReelHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.zinePage ? (
    // Zine: "Opening Hours" and "Find me" on a torn panel of newsprint.
    <ProviderZineHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.parlourPage ? (
    // Parlour: "Hours" and "Find me" as two columns under one hairline.
    <ProviderParlourHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.salonPage ? (
    // Salon: the dark foot, "See you soon", Hours and Find me (the area) and Book.
    <ProviderSalonFoot
      area={area}
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
      onBookNow={onBookNow}
    />
  ) : pageStyle.brandBoardPage ? (
    // Brand board: "Hours" and "Find me" side by side on the deep tile.
    <ProviderBrandBoardHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.linenPage ? (
    // Linen: "Hours" and "Find me" as two columns under small spaced labels.
    <ProviderLinenHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.teahousePage ? (
    // Teahouse: "Hours" and "Find me" as two columns on a white card under a brown rule.
    <ProviderTeahouseHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.pinstripePage ? (
    // Pinstripe: "Opening Hours" and "Get in Touch" in two outlined boxes.
    <ProviderPinstripeHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.afterglowPage ? (
    // Afterglow: "open hours" and "find me" as two centred columns.
    <ProviderAfterglowHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.zebraPage ? (
    // Zebra: the ways in and the hours in two boxes on paper.
    <ProviderZebraHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.afterDarkPage ? (
    // After Dark: "Working hours" and "Find me" as two columns split by a fine rule.
    <ProviderAfterDarkHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.plushPage ? (
    // Plush: the hours and the ways in as two columns between fine rules.
    <ProviderPlushHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.bulletinPage ? (
    // Bulletin: the hours and the ways in side by side, each line in an outlined pill.
    <ProviderBulletinHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.cocoaPage ? (
    // Cocoa: the hours and contact in two boxes, their glowing titles in the line.
    <ProviderCocoaHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.blushPage ? (
    // Blush: the contact and hours in the deposit's wobbly ringed boxes.
    <ProviderBlushHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.mosaicPage || pageStyle.policies === "mosaicTable" ? (
    // Mosaic (and a Custom page with its Ruled Table policies): the
    // hours and the ways in, each its own table under its own title.
    <ProviderMosaicHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.glazePage ? (
    // Glaze: the page's foot on a card, the name very big at its foot.
    <ProviderGlazeFoot
      name={name}
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.tonalPage ? (
    // Tonal: the page's foot on a card, rhode's footer columns.
    <ProviderTonalFoot
      name={name}
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.maisonPage ? (
    // Maison: the page's dark foot, the ways in and the hours under the wordmark.
    <ProviderMaisonFoot
      name={name}
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.blurPage ? (
    // Blur: the ways in as stacked heavy capitals, the first in the
    // ink and the rest soft, ending on a message; then the hours.
    <>
      <ProviderBlurContact
        contact={contact}
        palette={orderedPalette}
        onOpenLink={onOpenLink}
        onOpenPublicLink={onOpenPublicLink}
        onGetInTouch={onGetInTouch}
        scribble={<BlurScribble ink={scribbleInk} width={66} height={45} />}
      />
      <ProviderOpeningHoursSection openingHours={openingHours} loading={openingHoursLoading} palette={orderedPalette} />
    </>
  ) : pageStyle.hazePage ? (
    // Haze: the ways in two across beside small white circles, then the hours.
    <>
      <ProviderIconHoursContact
        contact={contact}
        openingHours={null}
        palette={orderedPalette}
        onOpenLink={onOpenLink}
        onOpenPublicLink={onOpenPublicLink}
        onGetInTouch={onGetInTouch}
        variant="haze"
      />
      <ProviderOpeningHoursSection openingHours={openingHours} loading={openingHoursLoading} palette={orderedPalette} />
    </>
  ) : pageStyle.glamHoursContact ? (
    // Glam: hours and contact on glowing panels, a silver bar for the area.
    <ProviderGlamHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.iconHoursContact ? (
    // Statement: one section, each line beside an icon in a solid circle.
    <ProviderIconHoursContact
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.billboardPage ? (
    // Billboard: "Stay connected with us" over a dark card of the ways in and hours.
    <ProviderBillboardConnect
      contact={contact}
      openingHours={shownHours}
      cutoutUri={cutoutUri}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.pairedHoursContact ? (
    // Collage: Contact and Opening hours side by side in ink tiles.
    <ProviderHoursContactPair
      contact={contact}
      openingHours={shownHours}
      palette={orderedPalette}
      onOpenLink={onOpenLink}
      onOpenPublicLink={onOpenPublicLink}
      onGetInTouch={onGetInTouch}
    />
  ) : pageStyle.framedHoursContact ? (
    // Outline: Contact and Opening hours side by side, each in its own
    // frame under its own title. With no hours, Contact takes the width.
    <View style={styles.framedPair}>
      <ProviderContactSection
        contact={contact}
        palette={orderedPalette}
        onOpenLink={onOpenLink}
        onOpenPublicLink={onOpenPublicLink}
        onGetInTouch={onGetInTouch}
        sectionStyle={styles.framedPairSide}
        compact
      />
      <ProviderOpeningHoursSection
        openingHours={openingHours}
        loading={openingHoursLoading}
        palette={orderedPalette}
        sectionStyle={styles.framedPairSide}
        compact
      />
    </View>
  ) : (
    <>
      <ProviderContactSection
        contact={contact}
        palette={orderedPalette}
        onOpenLink={onOpenLink}
        onOpenPublicLink={onOpenPublicLink}
        onGetInTouch={onGetInTouch}
      />

      <ProviderOpeningHoursSection openingHours={openingHours} loading={openingHoursLoading} palette={orderedPalette} />
    </>
  );
}

const styles = StyleSheet.create({
  framedPair: { flexDirection: "row", alignItems: "stretch", gap: 8 },
  framedPairSide: { flex: 1, paddingHorizontal: 10 },
});
