// src/features/providers/page/ProviderPageFoot.tsx
//
// What a style puts under its last section: Arc's name huge and faint, the
// thank-yous (Bulletin, Pinstripe, Parlour, Linen, Afterglow, Zebra, Reel), the
// tag-me parts (Zine, After Dark, Plush), Teahouse's Book pill and Brand board's Book. One place for both the profile
// (ProviderPageSheet) and Branding's Preview (ProfileStylePreview).

import React from "react";

import type { PageStyle } from "../../../constants/pageStyles";
import { sheetInk } from "../ProfilePageStyle";
import { instagramHandle } from "./SelfieSignOff";
import { ArcGhostName } from "../heroes/ArcHero";
import { BulletinThankYou } from "../heroes/BulletinHero";
import { PinstripeThankYou, pinstripeColours } from "../heroes/PinstripeHero";
import { ParlourThankYou, parlourColours } from "../heroes/ParlourHero";
import { LinenFoot, linenColours } from "../heroes/LinenHero";
import { TeahouseFoot, teahouseColours } from "../heroes/TeahouseHero";
import { BrandBoardBook } from "../heroes/BrandBoardHero";
import { brandBoardColours } from "../heroes/brandBoardColours";
import { ZineTagMe, zineColours } from "../heroes/ZineHero";
import { AfterglowThankYou, afterglowColours } from "../heroes/AfterglowHero";
import { ZebraThankYou, zebraColours } from "../heroes/ZebraHero";
import { AfterDarkTagMe, afterDarkColours } from "../heroes/AfterDarkHero";
import { PlushTagMe, plushColours } from "../heroes/PlushHero";
import { ReelThankYou, reelColours } from "../heroes/ReelHero";

export interface ProviderPageFootProps {
  pageStyle: PageStyle;
  name: string;
  instagram: string;
  /** Their photos for the thank-yous, picked as the page picks them. */
  selfiePhotos: string[];
  accent: string;
  /** Their colour exactly as picked, for a shape filled with it. */
  accentFill: string;
  /** The page behind the sheet. */
  pageBg: string;
  /** The theme's card colour and their Business Name Font: Brand board's Book. */
  cardColour?: string;
  brandFont?: string | null;
  isLinkOnly: boolean;
  /** Bulletin's "THANK YOU for Booking" points back up at the services. */
  onChooseService: () => void;
  onOpenPublicLink: (url: string) => void;
}

export function ProviderPageFoot({
  pageStyle,
  name,
  instagram,
  selfiePhotos,
  accent,
  accentFill,
  pageBg,
  cardColour,
  brandFont,
  isLinkOnly,
  onChooseService,
  onOpenPublicLink,
}: ProviderPageFootProps) {
  const ink = sheetInk(pageBg);
  const openInstagram = () => onOpenPublicLink(`https://instagram.com/${instagramHandle(instagram)}`);
  return (
    <>
      {/* Arc: their name huge and faint under everything, cut by the page's edges. */}
      {pageStyle.arcPage ? <ArcGhostName name={name} ink={ink.text} /> : null}

      {/* Bulletin: "THANK YOU for Booking", pointing back up at the services. */}
      {pageStyle.bulletinPage && !isLinkOnly ? <BulletinThankYou ink={ink.text} sub={ink.sub} onChooseService={onChooseService} /> : null}

      {/* Pinstripe: "THANK YOU for Reading" over one of their photos fading up, and their Instagram. */}
      {pageStyle.pinstripePage ? (
        <PinstripeThankYou
          photoUri={selfiePhotos[0]}
          handle={instagramHandle(instagram)}
          colours={pinstripeColours(accent, pageBg)}
          onInstagram={openInstagram}
        />
      ) : null}

      {/* Parlour: "Thank you for choosing me", and their Instagram. */}
      {pageStyle.parlourPage ? (
        <ParlourThankYou handle={instagramHandle(instagram)} colours={parlourColours(accent, pageBg)} onInstagram={openInstagram} />
      ) : null}

      {/* Brand board: Book now, a pill the page's width in their accent. */}
      {pageStyle.brandBoardPage && !isLinkOnly ? (
        <BrandBoardBook colours={brandBoardColours(pageBg, cardColour, accentFill)} pickedFont={brandFont} onBook={onChooseService} />
      ) : null}

      {/* Linen: a sand card asking if they're ready, with Book; then the name
        large in lowercase, their Instagram and the thank-you. */}
      {pageStyle.linenPage ? (
        <LinenFoot
          name={name}
          handle={instagramHandle(instagram)}
          colours={linenColours(accent, pageBg)}
          onBook={isLinkOnly ? undefined : onChooseService}
          onInstagram={openInstagram}
        />
      ) : null}

      {/* Teahouse: a pill of their colour the page's width, "book with {name}". */}
      {pageStyle.teahousePage ? (
        <TeahouseFoot name={name} colours={teahouseColours(accentFill, pageBg)} onBook={isLinkOnly ? undefined : onChooseService} />
      ) : null}

      {/* Zine: "TAG ME in your selfies" and their handle, when they have an Instagram. */}
      {pageStyle.zinePage && instagramHandle(instagram) ? (
        <ZineTagMe handle={instagramHandle(instagram)} colours={zineColours(accentFill, pageBg)} onInstagram={openInstagram} />
      ) : null}

      {/* Afterglow: "thank you", and with their Instagram a line asking to be tagged. */}
      {pageStyle.afterglowPage && !isLinkOnly ? (
        <AfterglowThankYou handle={instagramHandle(instagram)} colours={afterglowColours(accent, pageBg)} onInstagram={openInstagram} />
      ) : null}

      {/* Zebra: one of their photos, tilted, beside "THANK YOU for booking
        with me" and, with their Instagram, a tag asking to be tagged. */}
      {pageStyle.zebraPage && !isLinkOnly ? (
        <ZebraThankYou photoUri={selfiePhotos[0]} handle={instagramHandle(instagram)} colours={zebraColours(accent, pageBg)} onInstagram={openInstagram} />
      ) : null}

      {/* After Dark: one of their photos taped on beside a glowing "Tag me". */}
      {pageStyle.afterDarkPage && instagramHandle(instagram) ? (
        <AfterDarkTagMe photoUri={selfiePhotos[0]} handle={instagramHandle(instagram)} colours={afterDarkColours(accent, pageBg)} onInstagram={openInstagram} />
      ) : null}

      {/* Plush: "Tag me" beside one of their photos, tilted, and a fur heart. */}
      {pageStyle.plushPage && instagramHandle(instagram) ? (
        <PlushTagMe
          photoUri={selfiePhotos[0]}
          handle={instagramHandle(instagram)}
          ink={ink.text}
          sub={ink.sub}
          colours={plushColours(accent, pageBg)}
          onInstagram={openInstagram}
        />
      ) : null}

      {/* Reel: a little strip of two of their photos, "Thank you for booking
        with me", and with their Instagram "Tag me in your SELFIES". */}
      {pageStyle.reelPage && !isLinkOnly ? (
        <ReelThankYou
          photos={selfiePhotos}
          handle={instagramHandle(instagram)}
          ink={ink.text}
          sub={ink.sub}
          colours={reelColours(accent, pageBg)}
          onInstagram={instagramHandle(instagram) ? openInstagram : undefined}
        />
      ) : null}
    </>
  );
}
