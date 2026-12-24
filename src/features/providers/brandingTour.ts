/**
 * The words and order of the Branding walk-through (owner, 2026-12-24:
 * providers didn't know Preview is where the styles and the page's layout
 * are, or what Branding holds). Kept apart from the screens so the copy can
 * be tested; the screens add a ref to each step by key.
 *
 * Two short spotlight tours, because the second half rings things that only
 * exist inside Preview:
 *   - Branding: the first visit to Branding, replayed from the ⓘ by its title.
 *   - Preview: the first time Preview opens (and the next time after a replay).
 */

export type BrandingTourKey = 'preview' | 'parts' | 'info';
export type BrandingPreviewTourKey = 'styles' | 'options' | 'close' | 'badge';

export interface BrandingTourStep<K extends string> {
  key: K;
  title: string;
  body: string;
  icon: 'eye-outline' | 'albums-outline' | 'information-circle-outline' | 'swap-horizontal-outline' | 'options-outline' | 'color-palette-outline' | 'phone-portrait-outline';
  /** Corner radius of the spotlight, matching the thing it rings. */
  radius: number;
}

export const BRANDING_TOUR_STEPS: readonly BrandingTourStep<BrandingTourKey>[] = [
  {
    key: 'preview',
    title: 'Start with Preview',
    body: 'Tap Preview to see your page full screen, the way clients will. It’s where you pick your style and arrange your page.',
    icon: 'eye-outline',
    radius: 999,
  },
  {
    key: 'parts',
    title: 'One part at a time',
    body: 'Colours is your colours, backdrop, moving background and background photo. Layout is your style, photos and how your page opens. Name is the font and capitals of your business name. Custom is a page you put together yourself.',
    icon: 'albums-outline',
    radius: 14,
  },
  {
    key: 'info',
    title: 'See this again',
    body: 'Tap here whenever you want this walk-through again.',
    icon: 'information-circle-outline',
    radius: 999,
  },
];

export const BRANDING_PREVIEW_TOUR_STEPS: readonly BrandingTourStep<BrandingPreviewTourKey>[] = [
  {
    key: 'styles',
    title: 'Try a style',
    body: 'Tap any style down the side to see your page in it. The arrow tucks them away so you can see the whole page.',
    icon: 'swap-horizontal-outline',
    radius: 18,
  },
  {
    key: 'options',
    title: 'Arrange it here',
    body: 'Options holds what sets out your page: which photos go where, the order of your sections and what they’re called.',
    icon: 'options-outline',
    radius: 20,
  },
  {
    key: 'close',
    title: 'Colours and your name',
    body: 'Close Preview to change your colours or the font of your business name, then open it again to see them on your page.',
    icon: 'color-palette-outline',
    radius: 999,
  },
  {
    // Owner, 2026-12-24: say where the finished page is, working as clients
    // get it. That's the logo at the top right of the dashboard
    // (handleOpenClientView in ProviderMyProfileScreen), which only opens
    // once they're live. Owner asked for "dashboard", not "My Profile".
    key: 'badge',
    title: 'See it all working',
    body: 'This is a preview. To see your whole page as clients get it, with everything working, tap your logo at the top right of your dashboard. It opens once you’re live.',
    icon: 'phone-portrait-outline',
    radius: 999,
  },
];
