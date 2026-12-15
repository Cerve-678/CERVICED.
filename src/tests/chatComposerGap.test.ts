import {
  COMPOSER_GAP_ABOVE_HOME_BAR,
  COMPOSER_GAP_ABOVE_KEYBOARD,
  composerBottomGap,
} from '../features/messaging/composerGap';
import { readFileSync } from 'fs';
import { join } from 'path';

describe('the space under a chat message box', () => {
  const base = { bottomInset: 34, keyboardVisible: false, tabBarHidden: true, tabBarClearance: 90 };

  it('sits above the home bar, not on it', () => {
    expect(composerBottomGap(base)).toBe(34 + COMPOSER_GAP_ABOVE_HOME_BAR);
  });

  it('keeps a gap on a phone with no home bar too', () => {
    expect(composerBottomGap({ ...base, bottomInset: 0 })).toBe(COMPOSER_GAP_ABOVE_HOME_BAR);
  });

  it('keeps a smaller gap above the keyboard', () => {
    expect(composerBottomGap({ ...base, keyboardVisible: true })).toBe(COMPOSER_GAP_ABOVE_KEYBOARD);
  });

  it('clears the floating bottom nav when it shows', () => {
    expect(composerBottomGap({ ...base, tabBarHidden: false })).toBe(90);
  });

  it.each([
    'src/screens/client/ProviderChatScreen.tsx',
    'src/screens/provider/ProviderConversationScreen.tsx',
  ])('%s places its message box with it', (file) => {
    const source = readFileSync(join(__dirname, '..', '..', file), 'utf8');
    expect(source).toContain('composerBottomGap({');
  });
});
