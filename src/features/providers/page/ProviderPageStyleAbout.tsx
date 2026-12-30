// src/features/providers/page/ProviderPageStyleAbout.tsx
//
// The About part in each style's own form (Bento, Signpost, Blur, Zine,
// Afterglow, Billboard, Zebra, After Dark, Plush, Reel, Statement) and the
// plain About with its sign-off. One place for both the profile
// (ProviderPageSheet) and Branding's Preview (ProfileStylePreview), so the
// Preview shows the same About the page does. Classic's tabbed card,
// Editorial's band, Glaze and Tonal stay with their callers.

import React from "react";
import { StyleSheet, View } from "react-native";
import type { StyleProp, TextStyle, ViewInstance } from "react-native";

import type { PageStyle } from "../../../constants/pageStyles";
import { accentOnSheet } from "../../../constants/providerThemes";
import { DynamicText } from "../../../components/DynamicText";
import { AboutWithPortrait } from "./AboutPortrait";
import { ExpandableAboutText } from "../ExpandableAboutText";
import { AboutSignOff, PageSection, isSolidHex, sectionInk, type PageStylePalette } from "../ProfilePageStyle";
import { StatementAbout } from "../heroes/StatementHero";
import { PlushAbout, plushColours } from "../heroes/PlushHero";
import { AfterDarkAbout, afterDarkColours } from "../heroes/AfterDarkHero";
import { ZebraAbout, zebraColours } from "../heroes/ZebraHero";
import { BILLBOARD_PLAIN, BillboardAbout, billboardColours } from "../heroes/BillboardHero";
import { AfterglowAbout, afterglowColours } from "../heroes/AfterglowHero";
import { PARLOUR_BODY } from "../heroes/ParlourHero";
import { LINEN_SANS, LinenAboutPhotos, linenAboutPair, linenColours } from "../heroes/LinenHero";
import { ZineAbout, zineColours } from "../heroes/ZineHero";
import { TEAHOUSE_BODY, TeahouseAbout, teahouseColours } from "../heroes/TeahouseHero";
import { sectionLabel } from "./sectionTitles";
import { ReelAbout, reelColours } from "../heroes/ReelHero";
import { BentoAbout } from "../heroes/BentoHero";
import { BlurAbout, blurAboutParts, blurRed } from "../heroes/BlurHero";
import { SignpostAbout, signpostColours } from "../heroes/SignpostHero";

export interface ProviderPageStyleAboutProps {
  pageStyle: PageStyle;
  aboutText: string;
  name: string;
  portraitUri: string | null | undefined;
  /** What they do, as the top's kicker ("LASH ARTIST"). */
  kicker: string;
  accent: string;
  /** Their colour exactly as picked, for a shape filled with it. */
  accentFill: string;
  /** The page behind the sheet. */
  pageBg: string;
  /** The About section's place in the page's colours. */
  aboutPalette: PageStylePalette;
  bodyFont: StyleProp<TextStyle>;
  /** After Dark's two taped photos. */
  aboutPhotos: React.ComponentProps<typeof AfterDarkAbout>["photos"];
  /** Just the photos they picked for the About (Linen's: the big one, then the one over its corner). */
  aboutPicks?: readonly string[];
  instagram: string;
  onMessage: () => void;
  onInstagram: (() => void) | undefined;
  /** Bento's block that jumps to the services; none on a link-only page. */
  onBook: (() => void) | undefined;
  onCollapse?: () => void;
  /** Where the About sits, for the jump bar. */
  containerRef?: React.Ref<ViewInstance>;
  /** Drawn in place of their words when they haven't written any (the Preview's bars). */
  placeholder?: React.ReactNode;
}

/** Nothing to do when the About folds back up. */
const noCollapse = () => {};
const NO_PICKS: readonly string[] = [];

/** Whether the style draws its About in the sheet (rather than only in the top). */
export function drawsStyleAbout(style: PageStyle): boolean {
  return (
    style.hero === "bentoTop" || style.hero === "statementTop" || !!style.signpostPage || !!style.blurPage || !!style.zinePage
    || !!style.afterglowPage || !!style.billboardPage || !!style.zebraPage || !!style.afterDarkPage || !!style.plushPage
    || !!style.reelPage || !style.aboutInHero
  );
}

/** The About for the page style, or null when the style draws it elsewhere (in the top). */
export function ProviderPageStyleAbout({
  pageStyle,
  aboutText,
  name,
  portraitUri,
  kicker,
  accent,
  accentFill,
  pageBg,
  aboutPalette,
  bodyFont,
  aboutPhotos,
  aboutPicks = NO_PICKS,
  instagram,
  onMessage,
  onInstagram,
  onBook,
  onCollapse = noCollapse,
  containerRef,
  placeholder = null,
}: ProviderPageStyleAboutProps) {
  const hasAbout = !!aboutText.trim();
  return pageStyle.hero === "bentoTop" ? (
    // Bento: their About in small heavy capitals over a block of
    // their colour that jumps to the services, their photo beside it.
    <View ref={containerRef} collapsable={false} style={styles.bentoAbout}>
      <BentoAbout uri={portraitUri} name={name} accent={accentFill} onBook={onBook}>
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[styles.aboutText, styles.bentoAboutText, { color: sectionInk(aboutPalette).text }]}
            linkStyle={styles.moreButton}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </BentoAbout>
      {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
    </View>
  ) : pageStyle.signpostPage ? (
    // Signpost: their About on a band a step from the page under
    // "Meet your artist", centred, with a pill of ways in.
    <View ref={containerRef} collapsable={false} style={styles.signpostAbout}>
      <SignpostAbout accent={accent} page={pageBg} onMessage={onMessage} instagram={instagram || undefined} onInstagram={onInstagram}>
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[styles.aboutText, styles.signpostAboutText, { color: signpostColours(accent, pageBg).bandInk.text }]}
            linkStyle={[styles.moreButton, styles.signpostMore]}
            linkTextStyle={[styles.moreButtonText, { color: signpostColours(accent, pageBg).bandInk.text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </SignpostAbout>
      {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
    </View>
  ) : pageStyle.blurPage ? (
    // Blur: a photo of them with a cross drawn on it, their About
    // beside it, the first sentence in heavy capitals, the rest light.
    <View ref={containerRef} collapsable={false} style={styles.blurAbout}>
      <BlurAbout
        uri={portraitUri}
        name={name}
        accent={blurRed(accent, aboutPalette.background)}
        lead={
          blurAboutParts(aboutText).lead ? (
            <DynamicText style={[styles.blurAboutLead, { color: sectionInk(aboutPalette).text }]} text={blurAboutParts(aboutText).lead} />
          ) : null
        }
      >
        {!hasAbout ? (
          placeholder
        ) : blurAboutParts(aboutText).rest ? (
          <ExpandableAboutText
            text={blurAboutParts(aboutText).rest}
            translate
            textStyle={[styles.aboutText, styles.blurAboutText, { color: sectionInk(aboutPalette).sub }]}
            linkStyle={styles.moreButton}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : null}
      </BlurAbout>
      {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
    </View>
  ) : pageStyle.zinePage ? (
    // Zine: their words in an outlined round box, with no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <ZineAbout colours={zineColours(accentFill, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}>
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[
              styles.aboutText,
              styles.zineAboutText,
              { color: zineColours(accentFill, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg).ink },
            ]}
            linkStyle={styles.moreButton}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </ZineAbout>
    </View>
  ) : pageStyle.afterglowPage ? (
    // Afterglow: their portrait on two tilted cards beside "Meet
    // Nia" and their words, signed, with no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <AfterglowAbout uri={portraitUri} name={name} colours={afterglowColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}>
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[
              styles.aboutText,
              styles.afterglowAboutText,
              { color: afterglowColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg).ink },
              bodyFont,
            ]}
            linkStyle={[styles.moreButton, styles.statementMore]}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </AfterglowAbout>
    </View>
  ) : pageStyle.billboardPage ? (
    // Billboard: their photo beside "MEET YOUR ARTIST" and their
    // name in a script, their words centred under, no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <BillboardAbout uri={portraitUri} name={name} colours={billboardColours(accentFill, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}>
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[
              styles.aboutText,
              styles.billboardAboutText,
              { color: billboardColours(accentFill, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg).body },
              bodyFont,
            ]}
            linkStyle={[styles.moreButton, styles.statementMore]}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </BillboardAbout>
    </View>
  ) : pageStyle.zebraPage ? (
    // Zebra: "MEET YOUR" over what they do in a script and their
    // words, beside their portrait in an arch, with no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <ZebraAbout
        uri={portraitUri}
        name={name}
        kicker={kicker}
        colours={zebraColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}
      >
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[
              styles.aboutText,
              styles.zebraAboutText,
              { color: zebraColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg).soft },
              bodyFont,
            ]}
            linkStyle={styles.moreButton}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </ZebraAbout>
    </View>
  ) : pageStyle.afterDarkPage ? (
    // After Dark: "INTRODUCING YOUR" and what they do in a glowing
    // script over their words, beside two of their photos taped
    // on, with no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <AfterDarkAbout
        kicker={kicker}
        photos={aboutPhotos}
        colours={afterDarkColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}
      >
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[
              styles.aboutText,
              styles.afterDarkAboutText,
              { color: afterDarkColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg).soft },
              bodyFont,
            ]}
            linkStyle={[styles.moreButton, styles.statementMore]}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </AfterDarkAbout>
    </View>
  ) : pageStyle.plushPage ? (
    // Plush: their portrait in a fur ring beside "MEET <name>",
    // signed "Yours, <name>", with no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <PlushAbout
        uri={portraitUri}
        name={name}
        ink={sectionInk(aboutPalette).text}
        colours={plushColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}
      >
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[styles.aboutText, styles.plushAboutText, { color: sectionInk(aboutPalette).sub }, bodyFont]}
            linkStyle={styles.moreButton}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </PlushAbout>
    </View>
  ) : pageStyle.reelPage ? (
    // Reel: their portrait in a ring of their colour beside their
    // name in script over "YOUR HAIR ARTIST", with no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <ReelAbout
        uri={portraitUri}
        name={name}
        kicker={kicker}
        ink={sectionInk(aboutPalette).text}
        colours={reelColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}
      >
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[styles.aboutText, styles.statementAboutText, { color: sectionInk(aboutPalette).sub }, bodyFont]}
            linkStyle={[styles.moreButton, styles.statementMore]}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </ReelAbout>
      {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
    </View>
  ) : pageStyle.hero === "statementTop" ? (
    // Statement: their About beside a tall photo of them, under
    // "YOUR LASH ARTIST" and their name in script, with no title above.
    <View ref={containerRef} collapsable={false} style={styles.statementAbout}>
      <StatementAbout uri={portraitUri} name={name} kicker={kicker} ink={sectionInk(aboutPalette).text}>
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[styles.aboutText, styles.statementAboutText, { color: sectionInk(aboutPalette).sub }, bodyFont]}
            linkStyle={[styles.moreButton, styles.statementMore]}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </StatementAbout>
      {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
    </View>
  ) : pageStyle.teahousePage ? (
    // Teahouse: a big panel of their colour, their initials huge on the left,
    // the About's label and their words beside them, with no title above.
    <View ref={containerRef} collapsable={false}>
      <TeahouseAbout
        name={name}
        label={sectionLabel(aboutPalette.sectionTitles, "about")}
        colours={teahouseColours(accentFill, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}
      >
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[styles.aboutText, styles.teahouseAboutText, { color: teahouseColours(accentFill, pageBg).onPink }, bodyFont]}
            linkStyle={styles.moreButton}
            linkTextStyle={[styles.moreButtonText, { color: teahouseColours(accentFill, pageBg).onPink }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
      </TeahouseAbout>
      {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
    </View>
  ) : pageStyle.linenPage ? (
    // Linen: a big rounded photo with a second over its corner, then the
    // title and their words. Both can be picked (Preview → Options); unpicked,
    // the big one is their own photo and the second their first work photo.
    <View ref={containerRef} collapsable={false}>
      <LinenAboutPhotos
        {...linenAboutPair(aboutPicks, portraitUri, aboutPhotos)}
        name={name}
        colours={linenColours(accent, isSolidHex(aboutPalette.background) ? aboutPalette.background : pageBg)}
      />
      <PageSection section="about" palette={aboutPalette}>
        {hasAbout ? (
          <ExpandableAboutText
            text={aboutText}
            translate
            textStyle={[styles.aboutText, styles.linenAboutText, { color: sectionInk(aboutPalette).sub }, bodyFont]}
            linkStyle={styles.moreButton}
            linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
            onCollapse={onCollapse}
          />
        ) : (
          placeholder
        )}
        {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
      </PageSection>
    </View>
  ) : !pageStyle.aboutInHero ? (
    <View ref={containerRef} collapsable={false}>
      <PageSection section="about" palette={aboutPalette}>
        {/* Parlour's top shows their logo, so A photo of you sits here, on the right (owner, 2026-12-23). */}
        <AboutWithPortrait
          uri={portraitUri}
          name={name}
          ringColor={sectionInk(aboutPalette).text}
          tall={!!pageStyle.tallPortrait}
          right={!!pageStyle.parlourPage}
        >
          {hasAbout ? (
            <ExpandableAboutText
              text={aboutText}
              translate
              textStyle={[
                styles.aboutText,
                { color: sectionInk(aboutPalette).sub },
                pageStyle.parlourPage && [styles.parlourAboutText, { color: sectionInk(aboutPalette).text }],
                bodyFont,
                pageStyle.tallPortrait && styles.centredAbout,
                pageStyle.spacedAbout && [styles.centredAbout, styles.spacedAbout, { color: accentOnSheet(accent, aboutPalette.background, 4.5) }],
              ]}
              linkStyle={styles.moreButton}
              linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
              onCollapse={onCollapse}
            />
          ) : (
            placeholder
          )}
        </AboutWithPortrait>
        {pageStyle.signOff && hasAbout ? <AboutSignOff name={name} palette={aboutPalette} /> : null}
      </PageSection>
    </View>
  ) : null;
}

const styles = StyleSheet.create({
  bentoAbout: { marginTop: 8, marginBottom: 34 },
  signpostAbout: { marginBottom: 30 },
  blurAbout: { marginTop: 22, marginBottom: 26 },
  statementAbout: { marginBottom: 30 },
  bentoAboutText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 11, lineHeight: 16, textTransform: "uppercase" },
  signpostAboutText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11.5, lineHeight: 18, textAlign: "center" },
  signpostMore: { alignSelf: "center" },
  blurAboutLead: { fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 16, textTransform: "uppercase" },
  blurAboutText: { fontFamily: "Jost-Light", fontWeight: "400", fontSize: 11, lineHeight: 15.5, textTransform: "uppercase", marginTop: 10 },
  zineAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 13, lineHeight: 20 },
  afterglowAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 13, lineHeight: 21, textAlign: "center" },
  billboardAboutText: { fontFamily: BILLBOARD_PLAIN, fontWeight: "400", fontSize: 15, lineHeight: 22, textAlign: "center" },
  zebraAboutText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11, lineHeight: 18 },
  afterDarkAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 11.5, lineHeight: 19, textAlign: "center" },
  plushAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 12, lineHeight: 19 },
  statementAboutText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 12.5, lineHeight: 20, letterSpacing: 0.4, textAlign: "center" },
  statementMore: { alignSelf: "center" },
  teahouseAboutText: { fontFamily: TEAHOUSE_BODY, fontWeight: "400", fontSize: 14, lineHeight: 22 },
  linenAboutText: { fontFamily: LINEN_SANS, fontWeight: "400", fontSize: 16, lineHeight: 27 },
  parlourAboutText: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 16, lineHeight: 25 },
  centredAbout: { textAlign: "center" },
  spacedAbout: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 12, lineHeight: 22, letterSpacing: 1.8 },
  aboutText: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  moreButton: {
    alignSelf: "flex-start",
  },
  moreButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    fontWeight: "bold",
  },
});
