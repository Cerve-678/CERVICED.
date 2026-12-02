import { readFileSync } from 'fs';
import { join } from 'path';

// The website froze on service tabs: react-native-web fires onPressIn/onPressOut
// for a tap released inside its 50ms press delay only when the button also has
// an onPress, so a pill that changed tab in onPressOut ignored quick taps and
// clicks. The tab must change on onPress.
describe('CategoryTabPill', () => {
  const source = readFileSync(join(__dirname, '..', 'components', 'CategoryTabPill.tsx'), 'utf8');

  it('changes tab on onPress, not onPressOut', () => {
    expect(source).toMatch(/onPress=\{handlePress\}/);
    const pressOut = source.slice(source.indexOf('const handlePressOut'), source.indexOf('const handlePress ='));
    expect(pressOut).not.toContain('onPress()');
    const press = source.slice(source.indexOf('const handlePress ='), source.indexOf('const animatedStyle'));
    expect(press).toContain('onPress()');
  });

  it('never lets a missing haptics engine (the website) throw', () => {
    expect(source).toContain('Haptics.selectionAsync().catch(() => {})');
  });
});
