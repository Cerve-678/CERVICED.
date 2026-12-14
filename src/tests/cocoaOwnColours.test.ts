import * as fs from 'fs';
import * as path from 'path';
import { coloursOnStyleSwitch, getPageStyle, type StyleColourPick } from '../constants/pageStyles';

// Cocoa opens in its own colours when picked (owner, 2026-12-14): a cream
// page and top, a cocoa band glowing caramel. Leaving it untouched puts theirs back.
const theirs: StyleColourPick = {
  themeChoice: 'petal',
  customBackdrop: '#E3C7CF',
  customCard: '#F9E9EE',
  customAccent: '#D98BA6',
  sheetColor: '#F8ECF0',
};
const cocoa = getPageStyle('cocoa');
const classic = getPageStyle('classic');
const bulletin = getPageStyle('bulletin');

describe('Cocoa opens in its own colours', () => {
  it('lays on the cream page and caramel glow when Cocoa is picked', () => {
    const { pick, kept } = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    expect(pick).toEqual({ themeChoice: 'custom', customBackdrop: '#F6F1EC', customCard: '#FBF6F1', customAccent: '#3E2B23', sheetColor: '#F6F1EC' });
    expect(kept).toEqual(theirs);
  });

  it('puts their colours back when they leave Cocoa without changing them', () => {
    const into = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    const out = coloursOnStyleSwitch(cocoa, bulletin, into.pick, into.kept);
    expect(out.pick).toEqual(theirs);
    expect(out.kept).toBeNull();
  });

  it('keeps colours they picked while on Cocoa', () => {
    const into = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    const changed = { ...into.pick, customAccent: '#AA3355' };
    const out = coloursOnStyleSwitch(cocoa, classic, changed, into.kept);
    expect(out.pick).toEqual(changed);
    expect(out.kept).toBeNull();
  });

  it('leaves colours alone between styles without their own', () => {
    expect(coloursOnStyleSwitch(classic, bulletin, theirs, null)).toEqual({ pick: theirs, kept: null });
  });

  it('only Cocoa brings its own colours', () => {
    const own = ['classic', 'bulletin', 'mosaic', 'maison', 'cocoa'].filter(key => getPageStyle(key).ownColours);
    expect(own).toEqual(['cocoa']);
  });

  it('Branding lays them on when a style is picked', () => {
    const src = fs.readFileSync(path.join(__dirname, '../screens/provider/BrandingScreen.tsx'), 'utf8');
    expect(src).toContain('coloursOnStyleSwitch(from, to,');
    expect(src).toContain('handleThemeChange(colours.pick)');
  });
});
