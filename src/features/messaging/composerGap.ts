/**
 * The space under a chat's message box, shared by the client's and the
 * provider's chat so the box sits at the same height on both.
 *
 * Resting on a screen with no bottom nav, the box keeps a gap above the
 * phone's home bar rather than sitting right on it. With the keyboard up it
 * keeps a smaller gap above the keyboard. When the floating bottom nav is
 * showing, the box clears that instead.
 */
export const COMPOSER_GAP_ABOVE_HOME_BAR = 12;
export const COMPOSER_GAP_ABOVE_KEYBOARD = 16;

export function composerBottomGap({
  bottomInset,
  keyboardVisible,
  tabBarHidden,
  tabBarClearance,
}: {
  bottomInset: number;
  keyboardVisible: boolean;
  tabBarHidden: boolean;
  tabBarClearance: number;
}): number {
  if (keyboardVisible) return COMPOSER_GAP_ABOVE_KEYBOARD;
  if (!tabBarHidden) return tabBarClearance;
  return bottomInset + COMPOSER_GAP_ABOVE_HOME_BAR;
}
