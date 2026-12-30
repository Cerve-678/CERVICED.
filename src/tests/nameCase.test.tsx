// Pins Branding → Name's lettering pick (owner, 2026-12-08: "AA Ab aa"):
// nothing picked leaves every page exactly as it was, the pick survives a
// save beside every other part of profile_theme, an older build reads the
// rest unchanged, and every top letters the name through the pick rather
// than forcing its own capitals or lowercase.
import fs from 'fs';
import path from 'path';
import React from 'react';
import { View } from 'react-native';
import { render } from '@testing-library/react-native';

import { DEFAULT_CUSTOM_CHOICES } from '../constants/customPageStyle';
import { NAME_CASES, isNameCase, letterName } from '../constants/nameCase';
import { getPageStyle } from '../constants/pageStyles';
import { SHEET_BG, encodeThemeKey, parseThemeKey } from '../constants/providerThemes';
import { ProfileHeroLayout } from '../features/providers/ProfileHero';
import { backdropName } from '../features/providers/heroes/BackdropHero';
import { headlineName } from '../features/providers/heroes/HeadlineHero';
import { moodboardNameLines } from '../features/providers/heroes/MoodboardHero';
import { spotlightName } from '../features/providers/heroes/SpotlightHero';
import { studioWordmark } from '../features/providers/heroes/StudioHero';
import { tornNameLines } from '../features/providers/heroes/TornHero';

describe('letterName', () => {
  it('keeps the style\'s own case until something is picked', () => {
    expect(letterName('nailsbyjo', 'upper', null)).toBe('NAILSBYJO');
    expect(letterName('Amara Beauty', 'lower', null)).toBe('amara beauty');
    expect(letterName('mcKENZIE lashes', 'title', null)).toBe('Mckenzie Lashes');
    expect(letterName('McKenzie Lashes', 'asWritten', null)).toBe('McKenzie Lashes');
  });

  it('puts the pick over the style\'s own', () => {
    expect(letterName('McKenzie Lashes', 'upper', 'asWritten')).toBe('McKenzie Lashes');
    expect(letterName('McKenzie Lashes', 'upper', 'lower')).toBe('mckenzie lashes');
    expect(letterName('iLash', 'lower', 'upper')).toBe('ILASH');
  });

  it('keeps Ab exactly as typed, capitals and all', () => {
    expect(letterName('HAIR BY LISA', 'upper', 'asWritten')).toBe('HAIR BY LISA');
    expect(letterName('TKB Beauty', 'upper', 'asWritten')).toBe('TKB Beauty');
  });

  it('sets a name typed in capitals as a name under Aa, and leaves every other spelling as typed', () => {
    expect(letterName('HAIR BY LISA', 'upper', 'normal')).toBe('Hair by Lisa');
    expect(letterName('A TOUCH OF GLAM', 'upper', 'normal')).toBe('A Touch of Glam');
    expect(letterName("JO'S LASH-LOUNGE", 'upper', 'normal')).toBe("Jo's Lash-Lounge");
    expect(letterName('TKB LASHES', 'upper', 'normal')).toBe('TKB Lashes');
    expect(letterName('TKB Beauty', 'upper', 'normal')).toBe('TKB Beauty');
    expect(letterName('McKenzie Lashes', 'upper', 'normal')).toBe('McKenzie Lashes');
    expect(letterName('nailsbyjo', 'upper', 'normal')).toBe('nailsbyjo');
    expect(letterName('J', 'upper', 'normal')).toBe('J');
  });

  it('offers AA, Ab, Aa, aa and the drop cap in that order and reads nothing else as a pick', () => {
    expect(NAME_CASES).toEqual(['upper', 'asWritten', 'normal', 'lower', 'dropCap']);
    expect(isNameCase('dropCap')).toBe(true);
    expect(isNameCase('upper')).toBe(true);
    expect(isNameCase('UPPER')).toBe(false);
    expect(isNameCase('')).toBe(false);
    expect(isNameCase(undefined)).toBe(false);
  });
});

describe('the pick in profile_theme', () => {
  it('leaves the stored value exactly as it was when nothing is picked', () => {
    expect(encodeThemeKey('clay', SHEET_BG)).toBe('clay');
    expect(encodeThemeKey('clay', '#F8ECF0', 'glow', 'square', 'arch', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'none', null))
      .toBe(encodeThemeKey('clay', '#F8ECF0', 'glow', 'square', 'arch'));
    expect(parseThemeKey('clay|#F8ECF0|glow|square|arch').nameCase).toBeNull();
  });

  it('round-trips each pick as a ninth part, beside the other parts', () => {
    for (const pick of NAME_CASES) {
      const key = encodeThemeKey('garnet', '#F7E1E6', 'bloom', 'rounded', 'monogram', 'melt', DEFAULT_CUSTOM_CHOICES, 'AB', false, 'lava', pick);
      expect(key.split('|')).toHaveLength(9);
      const parts = parseThemeKey(key);
      expect(parts.nameCase).toBe(pick);
      expect(parts.monogram).toBe('AB');
      expect(parts.motion).toBe('lava');
      expect(parts.pageStyle).toBe('monogram');
    }
  });

  it('keeps a still background still when only the pick is written', () => {
    const parts = parseThemeKey(encodeThemeKey('garnet', SHEET_BG, 'blend', 'rounded', 'gazette', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'none', 'lower'));
    expect(parts.motion).toBe('none');
    expect(parts.pageStyle).toBe('gazette');
    expect(parts.nameCase).toBe('lower');
  });

  it('reads the same eight parts in a build from before the pick', () => {
    const key = encodeThemeKey('garnet', '#F7E1E6', 'bloom', 'rounded', 'typeset', 'melt', DEFAULT_CUSTOM_CHOICES, '', true, 'bokeh', 'asWritten');
    const older = key.split('|').slice(0, 8).join('|');
    const { nameCase: _ignored, ...rest } = parseThemeKey(key);
    const { nameCase: none, ...olderRest } = parseThemeKey(older);
    expect(none).toBeNull();
    expect(olderRest).toEqual(rest);
  });

  it('rides on the page style', () => {
    expect(getPageStyle('gazette', undefined, undefined, false, 'asWritten').nameCase).toBe('asWritten');
    expect(getPageStyle('gazette').nameCase).toBeUndefined();
  });
});

describe('the tops that set the name themselves', () => {
  it('keep their own lettering with nothing picked', () => {
    expect(tornNameLines('nailsbyjo').lines).toEqual(['NAILSBYJO']);
    expect(studioWordmark('Amara Beauty')).toBe('amara beauty.');
    expect(backdropName('Nails by Nara')).toEqual({ first: 'NAILS', joiner: 'BY', second: 'NARA' });
    expect(headlineName('Glow by Mia').caps).toBe('MIA.');
    expect(spotlightName('Glow Studio').caps).toBe('STUDIO');
    expect(moodboardNameLines('Amara Beauty', 400).lines.join(' ')).toBe('amara beauty');
  });

  it('follow the pick', () => {
    expect(tornNameLines('nailsbyjo', 'asWritten').lines).toEqual(['nailsbyjo']);
    expect(studioWordmark('Amara Beauty', 'upper')).toBe('AMARA BEAUTY.');
    expect(backdropName('Nails by Nara', 'asWritten')).toEqual({ first: 'Nails', joiner: 'by', second: 'Nara' });
    expect(headlineName('Glow by McKenzie', 'asWritten').caps).toBe('McKenzie.');
    expect(spotlightName('Glow Studio', 'lower').caps).toBe('studio');
    expect(moodboardNameLines('Amara Beauty', 400, 'asWritten').lines.join(' ')).toBe('Amara Beauty');
  });

  it('draws Gazette\'s headline as written once Ab is picked, in capitals before', () => {
    const top = (nameCase: 'asWritten' | null) => render(
      <ProfileHeroLayout
        pageStyle={getPageStyle('gazette', undefined, undefined, false, nameCase)}
        name="McKenzie Lashes" kicker="" location="Hackney, London"
        heroText="#111111" heroSub="#555555" heroIsDark={false}
        renderLogo={() => <View testID="logo" />}
        renderName={() => null}
        meta={null} details={null} about={null}
        accent="#8E5664" heroColour="#F5EEE9" cardColour="#FFFFFF"
      />,
    );
    expect(top(null).getByText('MCKENZIE LASHES')).toBeTruthy();
    expect(top('asWritten').getByText('McKenzie Lashes')).toBeTruthy();
  });

  it('draws Gazette\'s headline with its first letter twice as big once the drop cap is picked, letters as typed', () => {
    const top = render(
      <ProfileHeroLayout
        pageStyle={getPageStyle('gazette', undefined, undefined, false, 'dropCap')}
        name="McKenzie Lashes" kicker="" location="Hackney, London"
        heroText="#111111" heroSub="#555555" heroIsDark={false}
        renderLogo={() => <View testID="logo" />}
        renderName={() => null}
        meta={null} details={null} about={null}
        accent="#8E5664" heroColour="#F5EEE9" cardColour="#FFFFFF"
      />,
    );
    const cap = top.getByText('M');
    const line = top.getByText('McKenzie Lashes');
    const size = (node: typeof cap) => {
      const flat = ([] as unknown[]).concat(node.props['style']).flat(Infinity).filter(Boolean) as { fontSize?: number }[];
      return flat.reduce<number | undefined>((found, part) => part.fontSize ?? found, undefined);
    };
    expect(size(cap)).toBeGreaterThan(1.9 * (size(line) ?? 0));
  });

  it('give every top\'s name the drop cap, so a new top can\'t miss it', () => {
    const heroes = path.join(__dirname, '../features/providers/heroes');
    // A file that draws the name as a top's heading draws it through NameText
    // (or a lettering piece that takes dropCap: glow, chrome, embossed, Glaze).
    const missing = fs.readdirSync(heroes)
      .filter(f => f.endsWith('.tsx'))
      .filter(f => /accessibilityRole="header"[^>]*accessibilityLabel=\{name\}|accessibilityLabel=\{name\}[^>]*accessibilityRole="header"/.test(fs.readFileSync(path.join(heroes, f), 'utf8')))
      .filter(f => !/<NameText\b|\bdropCap\b/.test(fs.readFileSync(path.join(heroes, f), 'utf8')));
    expect(missing).toEqual([]);
  });

  it('never force the name\'s case themselves, so a new top can\'t miss the pick', () => {
    const dir = path.join(__dirname, '../features/providers');
    const files = [
      path.join(dir, 'ProfileHero.tsx'),
      ...fs.readdirSync(path.join(dir, 'heroes')).filter(f => f.endsWith('.tsx')).map(f => path.join(dir, 'heroes', f)),
    ];
    const forced = /\b(name(\.trim\(\))?|caps|lead|script|echo|curveName)\.to(Upper|Lower)Case\(\)/;
    const offenders = files.flatMap(file => fs.readFileSync(file, 'utf8').split('\n')
      .map((line, i) => ({ line, at: `${path.basename(file)}:${i + 1}` }))
      // Desktop's program file name ("amara.app") is a pretend filename, not the shown name.
      .filter(({ line }) => forced.test(line) && !line.includes('artistNameParts(name).lead.toLowerCase()'))
      .map(({ at }) => at));
    expect(offenders).toEqual([]);
  });
});
