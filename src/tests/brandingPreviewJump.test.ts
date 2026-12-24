import fs from 'fs';
import path from 'path';
import {
  blockOfSection,
  customPartPlace,
  movedBlock,
  pickedSpotPlace,
  policyLookPlace,
  renamedBlock,
  scrollYFor,
} from '../features/providers/page/previewJump';
import type { PageBlockKey } from '../features/providers/page/sectionOrder';

// Branding's full Preview jumps to the part of the page a change was made to.

const ORDER: PageBlockKey[] = ['about', 'policies', 'services', 'reviews', 'photos'];

describe('movedBlock', () => {
  it('finds a section dragged down', () => {
    expect(movedBlock(ORDER, ['policies', 'services', 'about', 'reviews', 'photos'])).toBe('about');
  });
  it('finds a section dragged up', () => {
    expect(movedBlock(ORDER, ['about', 'photos', 'policies', 'services', 'reviews'])).toBe('photos');
  });
  it('finds two neighbours swapped', () => {
    expect(['policies', 'services']).toContain(movedBlock(ORDER, ['about', 'services', 'policies', 'reviews', 'photos']));
  });
  it('finds a section added', () => {
    expect(movedBlock(ORDER, [...ORDER, 'ownSections'])).toBe('ownSections');
  });
  it('is null when nothing moved', () => {
    expect(movedBlock(ORDER, [...ORDER])).toBeNull();
  });
});

describe('renamedBlock', () => {
  it('finds the section given its own name', () => {
    expect(renamedBlock(null, { services: 'The menu' })).toBe('services');
    expect(renamedBlock({ hours: 'When' }, { hours: 'When I work' })).toBe('hoursContact');
  });
  it('is null when no name changed', () => {
    expect(renamedBlock({ about: 'Me' }, { about: 'Me' })).toBeNull();
  });
  it('knows the block each section is in', () => {
    expect(blockOfSection('portfolio')).toBe('photos');
    expect(blockOfSection('policyPages')).toBe('policyPictures');
  });
});

describe('pickedSpotPlace', () => {
  it('goes to the spot whose photos changed', () => {
    expect(pickedSpotPlace(null, { about: ['a'] })).toBe('about');
    expect(pickedSpotPlace({ about: ['a'] }, { about: ['a'], tagMe: ['b'] })).toBe('foot');
    expect(pickedSpotPlace({ menu: ['a'] }, { menu: ['a', 'c'] })).toBe('services');
  });
});

describe('places', () => {
  it('puts story rings at the start of the sections, other looks at their own section', () => {
    expect(policyLookPlace('story')).toBe('sheet');
    expect(policyLookPlace('melt')).toBe('policyPictures');
  });
  it('maps every Tap Your Page part', () => {
    expect(customPartPlace('top')).toBe('top');
    expect(customPartPlace('services')).toBe('services');
    expect(customPartPlace('headingStyle')).toBe('sheet');
  });
});

describe('scrollYFor', () => {
  it('scrolls a section to just under the buttons', () => {
    expect(scrollYFor('services', 500, { services: 300 }, 110)).toBe(690);
    expect(scrollYFor('foot', 500, { foot: 1200 }, 110)).toBe(1590);
    expect(scrollYFor('sheet', 500, {}, 110)).toBe(390);
  });
  it('goes to the very top for the top', () => {
    expect(scrollYFor('top', undefined, {}, 110)).toBe(0);
  });
  it('keeps still for a place that is not on the page', () => {
    expect(scrollYFor('reviews', 500, {}, 110)).toBeNull();
    expect(scrollYFor('about', undefined, { about: 0 }, 110)).toBeNull();
  });
});

describe('wiring', () => {
  const screen = fs.readFileSync(path.join(__dirname, '../screens/provider/BrandingScreen.tsx'), 'utf8');
  const preview = fs.readFileSync(path.join(__dirname, '../features/providers/ProfileStylePreview.tsx'), 'utf8');
  it('passes the jump to the full Preview page', () => {
    expect(screen).toContain('jumpTo={previewJump}');
  });
  it('jumps only while the Preview is open, for every Options setting', () => {
    for (const value of ['cutoutUrl', 'heroPicked', 'heroFrames', 'portraitUrl', 'pagePhotoPicks', 'styleWithTitles', 'sectionOrder', 'ownSectionNames', 'policyLook', 'cardShape', 'tapPart', 'customChoices']) {
      expect(screen).toMatch(new RegExp(`useJumpOnChange\\(${value}, previewOpen,`));
    }
  });
  it('measures each section and the foot in the page', () => {
    expect(preview).toContain('placeTops.current[key] = e.nativeEvent.layout.y');
    expect(preview).toContain('placeTops.current.foot = e.nativeEvent.layout.y');
    expect(preview).toContain('scrollRef.current?.scrollTo({ y, animated: true })');
  });
});
