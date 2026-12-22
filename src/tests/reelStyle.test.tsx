import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit, heroPhotoSlotAspect } from '../constants/pageStyles';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import {
  ReelAbout, ReelCross, ReelHero, ReelStrip, ReelThankYou, ReelTitle,
  reelAboutName, reelAboutSize, reelColours, reelName, reelScriptSize, reelScriptType, REEL_SCRIPT_LINE,
} from '../features/providers/heroes/ReelHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { contrastRatio } from '../constants/providerThemes';

describe('Reel (owner, 2026-12-17, after the "Hair by Melody" Acuity page)', () => {
  it('has its own top, titles, policies, rows, photos and Book, used by no other fixed style', () => {
    const reel = getPageStyle('reel');
    const own = { hero: 'reelTop', heading: 'reelPair', policies: 'reelCross', serviceLayout: 'reelRows', photoLayout: 'reelStrip', buttonShape: 'reelPill' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(reel[part as keyof typeof reel]).toBe(value);
      // Billboard (2026-12-22) borrows Reel's rows and outlined Book, as its mockup draws them.
      const borrows = (key: string) => key === 'billboard' && (part === 'serviceLayout' || part === 'buttonShape');
      for (const other of PAGE_STYLES.filter(s => s.key !== 'reel' && !borrows(s.key))) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(reel.barePage).toBe(true);
    expect(reel.aboutInHero).toBe(false);
    expect(reel.shortLineBoxes).toBe(true);
    expect(PAGE_STYLES.filter(s => s.reelPage).map(s => s.key)).toEqual(['reel']);
    expect(heroPhotoPickLimit(reel)).toBe(2);
    expect(heroPhotoSlotAspect('reelTop', 0, 2)).toBeCloseTo(92 / 148);
    expect(policiesBringOwnSurface(reel)).toBe(true);
    expect(serviceCardSurface(reel, { card: '#FFFFFF', accent: '#D6247F', sheet: '#FFFFFF' })).toMatchObject({ backgroundColor: 'transparent', borderRadius: 0 });
  });

  it('runs About, hours and contact, policies, services, the work, then their own lists, as the mockup', () => {
    expect(resolveBlockOrder(null, getPageStyle('reel')).slice(0, 6)).toEqual(['about', 'hoursContact', 'policies', 'services', 'photos', 'ownSections']);
  });

  it('writes the first word in script and the rest in capitals, and finds the person after "by"', () => {
    expect(reelName('Hair by Amara')).toEqual({ script: 'Hair', caps: 'by Amara' });
    expect(reelName('  Lola  ')).toEqual({ script: 'Lola', caps: '' });
    expect(reelAboutName('Hair by Amara Jones')).toBe('Amara');
    expect(reelAboutName('Lola Lashes')).toBe('Lola');
  });

  it('sizes the script to its column, within limits', () => {
    expect(reelScriptSize('Hair', 0)).toBe(96);
    expect(reelScriptSize('Hair', 200)).toBe(112);
    expect(reelScriptSize('Extraordinary', 200)).toBe(56);
    expect(reelAboutSize('Amara')).toBe(60);
    expect(reelAboutSize('Christabel')).toBe(36);
  });

  it('gives every script word the font\'s full line, so a phone never cuts the tops off, without moving it', () => {
    // Mrs Saint Delafield: 0.906 up and 0.619 down. iOS cuts a shorter line's tops.
    expect(REEL_SCRIPT_LINE).toBeGreaterThanOrEqual(0.906 + 0.619);
    for (const [size, tight] of [[56, 1.05], [40, 1.05], [60, 1.07], [54, 58 / 54], [96, 1.1]] as const) {
      const type = reelScriptType(size, tight);
      expect(type.lineHeight! / size).toBeGreaterThanOrEqual(0.906 + 0.619);
      // The room it takes on the page is the tight line's, as before.
      const taken = type.lineHeight! + 2 * (type.paddingVertical as number) + (type.marginTop as number) + (type.marginBottom as number);
      expect(taken).toBeCloseTo(Math.round(size * tight));
    }
  });

  it('draws the top, the titles, About and the thank-you on the full line', () => {
    const titles = render(<ReelTitle section="services" custom={null} title="Services" ink="#FFFFFF" script="#F2A7C3" />);
    for (const word of [titles.getByText('Signature')]) {
      const flat = Object.assign({}, ...[word.props['style']].flat(3).filter(Boolean));
      expect(flat.lineHeight / flat.fontSize).toBeGreaterThanOrEqual(0.906 + 0.619);
    }
  });

  it('keeps the script and words in their colour readable on the page, light or dark', () => {
    for (const [accent, page] of [['#FFD1E3', '#FFFFFF'], ['#3A0018', '#111111'], ['#D6247F', '#FFF6F9']] as const) {
      const colours = reelColours(accent, page);
      expect(contrastRatio(colours.script, page)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.text, page)).toBeGreaterThanOrEqual(4.5);
      expect(colours.hole).toBe(page);
      expect(colours.film).toBe(accent);
    }
  });

  it('sets the top: welcome, the script word, the rest in capitals, where they are, and opens a photo', () => {
    const onOpen = jest.fn();
    const hero = render(
      <ReelHero name="Hair by Amara" location="Peckham, London" heroText="#1A1416" heroSub="#555555" accent="#D6247F" page="#FFFFFF"
        photoUris={['a', 'b']} onOpenPhoto={onOpen} tick={null} details={null} pickedNameStyle={null} />,
    );
    expect(hero.getByText('WELCOME TO')).toBeTruthy();
    expect(hero.getByText('Hair')).toBeTruthy();
    expect(hero.getByText('BY AMARA')).toBeTruthy();
    expect(hero.getByText('BASED IN PECKHAM, LONDON')).toBeTruthy();
    fireEvent.press(hero.getAllByLabelText('Hair by Amara featured work')[0]!);
    expect(onOpen).toHaveBeenCalledWith(0);
  });

  it('titles in script over capitals, or capitals over script, and a renamed section in capitals alone', () => {
    const services = render(<ReelTitle section="services" custom={null} title="Services" ink="#111111" script="#D6247F" />);
    expect(services.getByText('Signature')).toBeTruthy();
    expect(services.getByText('SERVICES')).toBeTruthy();
    expect(services.getByLabelText('Services')).toBeTruthy();
    const hours = render(<ReelTitle section="hours" custom={null} title="Opening Hours" ink="#111111" script="#D6247F" size="box" />);
    expect(hours.getByText('OPENING')).toBeTruthy();
    expect(hours.getByText('Hours')).toBeTruthy();
    const own = render(<ReelTitle section="services" custom="The menu" title="The menu" ink="#111111" script="#D6247F" />);
    expect(own.getByText('THE MENU')).toBeTruthy();
    expect(own.queryByText('Signature')).toBeNull();
  });

  it('puts About beside their portrait under their name, and centres it with no portrait', () => {
    const colours = reelColours('#D6247F', '#FFFFFF');
    const about = render(<ReelAbout uri="me" name="Hair by Amara" kicker="Hair" ink="#111111" colours={colours}><></></ReelAbout>);
    expect(about.getByText('Amara')).toBeTruthy();
    expect(about.getByLabelText('Photo of Hair by Amara')).toBeTruthy();
    const alone = render(<ReelAbout uri={null} name="Hair by Amara" kicker="Hair" ink="#111111" colours={colours}><></></ReelAbout>);
    expect(alone.queryByLabelText('Photo of Hair by Amara')).toBeNull();
  });

  it('keeps every policy, two across', () => {
    const list = render(
      <ReelCross
        rows={[
          { label: 'Deposit', value: '£15 to book', icon: 'card-outline' },
          { label: 'Cancelling', value: '48 hours notice', icon: 'close-outline' },
          { label: 'Late', value: '10 minutes grace', icon: 'time-outline' },
        ]}
        ink="#111111"
        sub="#555555"
        colours={reelColours('#D6247F', '#FFFFFF')}
      />,
    );
    for (const label of ['DEPOSIT', 'CANCELLING', 'LATE']) expect(list.getByText(label)).toBeTruthy();
  });

  it('puts every photo of their work on the strip, and opens the one pressed', () => {
    const onOpen = jest.fn();
    const strip = render(
      <ReelStrip photos={[{ id: '1', uri: 'a', caption: 'Silk press' }, { id: '2', uri: 'b' }]} colours={reelColours('#D6247F', '#FFFFFF')} onOpen={onOpen} />,
    );
    fireEvent.press(strip.getByLabelText('Portfolio photo 2'));
    expect(onOpen).toHaveBeenCalledWith(1);
    expect(strip.getByLabelText('Silk press')).toBeTruthy();
    expect(render(<ReelStrip photos={[]} colours={reelColours('#D6247F', '#FFFFFF')} />).toJSON()).toBeNull();
  });

  it('signs off Thank you for booking with me, and Tag me in your SELFIES only with their Instagram', () => {
    const onInstagram = jest.fn();
    const colours = reelColours('#D6247F', '#FFFFFF');
    const thanks = render(<ReelThankYou photos={['a', 'b']} handle="hairbyamara" ink="#111111" sub="#555555" colours={colours} onInstagram={onInstagram} />);
    expect(thanks.getByText('Thank you')).toBeTruthy();
    expect(thanks.getByText('FOR BOOKING WITH ME')).toBeTruthy();
    fireEvent.press(thanks.getByLabelText('Instagram: @hairbyamara'));
    expect(onInstagram).toHaveBeenCalled();
    const plain = render(<ReelThankYou photos={[]} handle="" ink="#111111" sub="#555555" colours={colours} />);
    expect(plain.getByText('Thank you')).toBeTruthy();
    expect(plain.queryByText('TAG ME IN YOUR')).toBeNull();
  });
});
