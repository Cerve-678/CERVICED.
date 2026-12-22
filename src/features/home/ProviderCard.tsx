import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../../contexts/ThemeContext';
import { FramedLogo } from '../../components/FramedLogo';
import { LOGO_CARD_SIZES } from '../../utils/logoFraming';
import { CircleStack } from '../../components/CircleStack';
import type { LogoCardSlot, LogoFraming } from '../../types/database';

interface ProviderCardProps {
  provider: { id?: string; name: string; service: string; logo: any; logoFraming?: LogoFraming | null };
  onPress: () => void;
  style: any;
  blurStyle: any;
  /** Which of the provider's framed card shapes this card is: the small
   *  (brandCardBlur) or large (providerBlur) Home card. Cards of any other
   *  shape fill and centre the logo. */
  logoSlot?: LogoCardSlot | undefined;
  /** The line under the name, in place of the service ("Not on CERVICED yet"
   *  on a listing). */
  subLine?: string | undefined;
  /** Show the whole logo, over a blurred copy of itself, instead of filling
   *  the card. For listings, whose logos are mostly small square profile
   *  pictures that blur when stretched across a wide card (owner, 2026-12-21). */
  wholeLogo?: boolean | undefined;
}

/** Compact provider card used by every Home discovery section. */
export const ProviderCard = memo<ProviderCardProps>(({ provider, onPress, style, blurStyle, logoSlot, subLine, wholeLogo }) => {
  const { palette: P } = useTheme();
  return (
    <TouchableOpacity style={style} onPress={onPress} activeOpacity={0.75}>
      <ProviderLogoField provider={provider} blurStyle={blurStyle} logoSlot={logoSlot} wholeLogo={wholeLogo} />
      <Text style={[styles.providerCardName, { color: P.text }]} numberOfLines={1}>{provider.name}</Text>
      <Text style={[styles.providerCardSub, { color: P.sub }]} numberOfLines={1}>{subLine ?? provider.service}</Text>
    </TouchableOpacity>
  );
});
ProviderCard.displayName = 'ProviderCard';

/** A Home card's picture: the provider's logo in the framing they set for
 *  this card shape, with the faces of people you follow who've been there.
 *  Shared by ProviderCard and Top rated's WideProviderCard. */
export const ProviderLogoField = memo<Pick<ProviderCardProps, 'provider' | 'blurStyle' | 'logoSlot' | 'wholeLogo'> & {
  /** Square corners on the logo, for a field that sits on top of a card body. */
  square?: boolean;
}>(({ provider, blurStyle, logoSlot, wholeLogo, square }) => {
  const { palette: P } = useTheme();
  // The framing a provider set for this card shape in Info Reg. Without it
  // the logo fills the card, exactly as before framing existed.
  const framed = logoSlot && provider.logo?.uri && provider.logoFraming?.[logoSlot];
  return (
    <View style={[blurStyle, { backgroundColor: P.card, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
      {framed ? (
        <FramedLogo
          uri={provider.logo.uri}
          framing={provider.logoFraming}
          slot={logoSlot}
          style={{ borderRadius: square ? 0 : LOGO_CARD_SIZES[logoSlot].radius }}
        />
      ) : provider.logo && wholeLogo ? (
        <>
          <Image source={provider.logo} style={styles.providerImage} contentFit="cover" blurRadius={18} transition={0} />
          <Image source={provider.logo} style={styles.providerImage} contentFit="contain" transition={0} />
        </>
      ) : provider.logo ? <Image source={provider.logo} style={styles.providerImage} contentFit="cover" transition={0} /> : (
        <View style={[styles.placeholderCard, { backgroundColor: P.surface }]}><Text style={[styles.placeholderText, { color: P.sub }]}>{provider.service}</Text></View>
      )}
      {/* Faces of people you follow who've been here (renders nothing otherwise). */}
      <CircleStack
        providerId={provider.id}
        providerName={provider.name}
        cardWidth={logoSlot ? LOGO_CARD_SIZES[logoSlot].width : undefined}
        style={styles.circle}
      />
    </View>
  );
});
ProviderLogoField.displayName = 'ProviderLogoField';

const styles = StyleSheet.create({
  // The parent card owns the clipping radius (12 for compact, 16 for large).
  // Giving every image a 16px radius left uncovered corners on compact cards.
  providerImage: { position: 'absolute', width: '100%', height: '100%' },
  circle: { position: 'absolute', top: 6, right: 6 },
  placeholderCard: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  placeholderText: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3, textAlign: 'center' },
  providerCardName: { fontSize: 12, fontWeight: '600', marginTop: 5, letterSpacing: 0.1 },
  providerCardSub: { fontSize: 11, fontWeight: '400', marginTop: 1, opacity: 0.8 },
});
