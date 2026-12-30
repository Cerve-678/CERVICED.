import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '../../contexts/ThemeContext';
import { useTranslation } from '../../i18n';
import type { TranslationKey } from '../../i18n/types';
import type { BeautyData } from '../../types/beautyProfile';
import type { MaintenanceItem } from '../../types/maintenance';
import { hairTypeFamily } from '../../constants/hairTypes';
import { getMaintenanceServiceType } from '../../constants/maintenanceServiceTypes';
import type { MaintenanceSuggestion } from '../../utils/maintenanceSuggestions';
import { beautyOptionLabel } from '../beauty-profile/options';
import { categoryOf, isAwaitingAnswer } from './presentation';
import { FONT_DISPLAY, ui } from './ui';

const swatches: Record<string, string> = {
  Nudes: '#CB9481', 'Milky white': '#FFF8EE', Pinks: '#ED92BA', Reds: '#C32341',
  Darks: '#431732', Pastels: '#C1B9F0', 'Brights / neons': '#FF6385',
  'Browns / earthy': '#90624C', Metallics: '#B8B8C3', 'Blues & greens': '#329892',
  Purples: '#925CB9', 'Black & white': '#252329',
};

const labels = {
  HAIR: 'maintenance.add.type.hair', NAILS: 'maintenance.add.type.nails',
  LASHES: 'maintenance.add.type.lashes', BROWS: 'maintenance.add.type.brows',
  MAKEUP: 'beautyProfile.hello.makeup', AESTHETICS: 'maintenance.add.type.skin',
} satisfies Record<string, TranslationKey>;
type Area = keyof typeof labels;

function Illustration({ area, profile, ink }: { area: Area; profile: BeautyData; ink: string }) {
  const family = hairTypeFamily(profile.hairType[0] ?? '');
  const waves = family === 'Coily' ? 5 : family === 'Curly' ? 3 : family === 'Wavy' ? 1 : 0;
  const colours = profile.nailColours.map(c => swatches[c]).filter(Boolean);
  const sharp = profile.nailShape.includes('Stiletto');
  const squared = profile.nailShape.some(s => ['Square', 'Coffin', 'Ballerina'].includes(s));
  const lashes = profile.lashMap;
  return (
    <Svg width={90} height={52} viewBox="0 0 90 52" accessible={false}>
      {area === 'HAIR' && Array.from({ length: 8 }, (_, i) => (
        <Path key={i} fill="none" stroke={ink} strokeWidth={i % 3 === 0 ? 2.5 : 1.2}
          d={`M${24 + i * 6} 4 ${waves
            ? `c12 ${10 / waves} -12 ${34 / waves} 0 ${44 / waves} `.repeat(waves)
            : 'c-6 14 -4 32 -12 44'}`} />
      ))}
      {area === 'NAILS' && [0, 1, 2, 3].map(i => (
        <Path key={i} transform={`translate(${5 + i * 21} ${i === 1 || i === 2 ? 3 : 9})`}
          d={sharp ? 'M0 32 Q0 18 8 0 Q16 18 16 32 Q8 40 0 32Z'
            : squared ? 'M0 32 V2 Q8 0 16 2 V32 Q8 40 0 32Z' : 'M0 32 V17 Q0 3 8 0 Q16 3 16 17 V32 Q8 40 0 32Z'}
          stroke={ink} strokeWidth={0.8} fill={colours[i % colours.length] ?? 'none'} />
      ))}
      {area === 'LASHES' && <>
        <Path d="M6 33 Q46 51 84 24" stroke={ink} strokeWidth={2} fill="none" />
        {Array.from({ length: 17 }, (_, i) => {
          const u = i / 16;
          const length = lashes[Math.round(u * (lashes.length - 1))] ?? (profile.lashStyle.includes('Cat eye') ? 6 + 11 * u : 11);
          return <Path key={i} d={`M${6 + 78 * u} ${33 + 36 * u - 45 * u * u} q${u * 9} -4 ${u * 12 - 4} ${-length * 1.45}`}
            stroke={ink} strokeWidth={1.4} fill="none" />;
        })}
      </>}
      {area === 'BROWS' && <Path fill={ink} d={profile.browStyle.includes('Straight')
        ? 'M5 24 Q60 16 86 28 Q60 24 5 34Z' : 'M5 28 Q52 4 62 14 L86 32 Q61 18 54 21 L7 39Z'} />}
      {area === 'MAKEUP' && <Path fill={ink} d="M4 25 Q34 6 45 16 Q54 6 86 25 Q46 61 4 25 M11 25 Q45 35 79 25 Q46 27 11 25" fillRule="evenodd" />}
      {area === 'AESTHETICS' && [0, 1, 2].map(i => <Rect key={i} x={25 + 6*i} y={4 + 6*i}
        width={40 - 12*i} height={44 - 12*i} rx={20 - 6*i} stroke={ink} fill="none" />)}
    </Svg>
  );
}

export function YourLook({ profile: p, items, suggestions }: {
  profile: BeautyData; items: readonly MaintenanceItem[]; suggestions: readonly MaintenanceSuggestion[];
}) {
  const { palette: P } = useTheme();
  const { t } = useTranslation();
  const words = (values: string[]) => [...new Set(values.filter(Boolean))].map(v => beautyOptionLabel(v, t)).join(' · ');
  const style = words([...p.styleVibe, ...p.styleAesthetics, p.styleRoutine]);
  const details: Record<Area, string> = {
    HAIR: words([...p.hairType, ...p.hairGoals]),
    NAILS: words([...p.nailLength, ...p.nailShape, ...p.nailStyle, ...p.nailColours, ...p.nailService]),
    LASHES: words([...p.lashStyle, p.lashCurl, p.lashStatus]),
    BROWS: words(p.browStyle),
    MAKEUP: words([...p.makeupFinish, ...p.makeupEyes, ...p.makeupLips]),
    AESTHETICS: words(p.skinType),
  };
  const [expanded, setExpanded] = React.useState(false);
  const active = items.filter(i => !i.paused && !isAwaitingAnswer(i) && i.kind === 'service');
  const areas = (Object.keys(labels) as Area[]).filter(a =>
    details[a] || active.some(i => categoryOf(i) === a)
    || suggestions.some(s => getMaintenanceServiceType(s.typeKey)?.searchCategory === a)
    || (a === 'LASHES' && p.lashMap.length > 0));
  const canExpand = areas.some(a => details[a].length > 44 || active.filter(i => categoryOf(i) === a).length > 1
    || suggestions.filter(s => getMaintenanceServiceType(s.typeKey)?.searchCategory === a).length > 1);
  if (!style && !areas.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[ui.label, { color: P.sub, marginTop: 0 }]}>{t('beautyProfile.hello.look').toUpperCase()}</Text>
        {canExpand && (
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} hitSlop={10} onPress={() => setExpanded(v => !v)}>
            <Text style={[ui.body, { color: P.accentText }]}>{t(expanded ? 'maintenance.ctx.showLess' : 'beautyProfile.hello.seeAll')}</Text>
          </TouchableOpacity>
        )}
      </View>
      {!!style && <Text style={{ fontFamily: FONT_DISPLAY, fontSize: 18, color: P.text }}>{style}</Text>}
      {!!areas.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {areas.map(area => {
          const kept = active.filter(i => categoryOf(i) === area).map(i => i.title);
          const ideas = suggestions.filter(s => getMaintenanceServiceType(s.typeKey)?.searchCategory === area);
          return (
            <View key={area} style={[ui.card, { width: 232, backgroundColor: P.card, borderColor: P.border, padding: 14, gap: 6 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: FONT_DISPLAY, fontSize: 16, flex: 1, color: P.text }}>{t(labels[area])}</Text>
                <Illustration area={area} profile={p} ink={P.accentText} />
              </View>
              {!!details[area] && <Text numberOfLines={canExpand && !expanded ? 2 : 0} style={[ui.body, { color: P.text }]}>{details[area]}</Text>}
              {!!kept.length && <Text numberOfLines={canExpand && !expanded ? 2 : 0} style={[ui.body, { color: P.sub }]}>{t('beautyProfile.hello.schedule')} · {kept.join(' · ')}</Text>}
              {!!ideas.length && <Text numberOfLines={canExpand && !expanded ? 2 : 0} style={[ui.body, { color: P.accentText }]}>{t('maintenance.setup.s3.title')} · {ideas.map(s => s.title).join(' · ')}</Text>}
            </View>
          );
        })}
      </ScrollView>}
    </View>
  );
}
