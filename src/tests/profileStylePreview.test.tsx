import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { CUSTOM_LAYOUTS, CUSTOM_PARTS, DEFAULT_CUSTOM_CHOICES, LAYOUT_PARTS, withPart } from '../constants/customPageStyle';
import { PAGE_STYLES } from '../constants/pageStyles';
import { encodeCustomTheme, encodeThemeKey, SHEET_BG } from '../constants/providerThemes';
import { ProfileStylePreview } from '../features/providers/ProfileStylePreview';
import type { DbPortfolioItem } from '../types/database';
import type { WeeklyOpeningHoursDay } from '../services/AvailabilityService';
import { tr } from '../i18n';
import { AfterglowAbout } from '../features/providers/heroes/AfterglowHero';
import { AfterDarkAbout, AfterDarkBackdrop } from '../features/providers/heroes/AfterDarkHero';
import { ZebraThankYou } from '../features/providers/heroes/ZebraHero';
import { BillboardTabs } from '../features/providers/heroes/BillboardHero';


// The page's own contact, hours and About parts read the display settings.
jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('expo-blur', () => {
  const { View } = jest.requireActual('react-native');
  return { BlurView: View };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, Feather: () => null }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: () => null, Path: () => null, Polygon: () => null, Defs: () => null, Text: () => null, TextPath: () => null }));
jest.mock('../features/providers/ProfileHeroBackdrop', () => ({
  __esModule: true,
  default: () => null,
  ProfileHeroFrontMotion: () => null,
  ProfileHeroPageMotion: () => null,
}));
jest.mock('../components/FramedLogo', () => ({ LogoCircle: () => null }));

function renderPreview(
  styleKey: (typeof PAGE_STYLES)[number]['key'],
  brandFont = 'default',
  content?: React.ComponentProps<typeof ProfileStylePreview>['content'],
  full = false,
  sheet = SHEET_BG,
) {
  return render(
    <ProfileStylePreview
      themeKey={encodeThemeKey('app', sheet, 'blend', 'rounded', styleKey)}
      gradient={['#4A2C20', '#F5F1EC']}
      accent="#4A2C1E"
      backgroundImage={null}
      brandFont={brandFont}
      name="Amara Lashes"
      logoUri={null}
      logoFraming={null}
      metaLabels={['LASHES', 'PECKHAM']}
      pillLabels={['LASHES', 'PECKHAM', 'HOME STUDIO']}
      kicker="LASHES"
      location="Peckham"
      content={content}
      rating="5.0"
      full={full}
    />,
  );
}

function renderAllBlackPreview(styleKey: (typeof PAGE_STYLES)[number]['key']) {
  return render(
    <ProfileStylePreview
      themeKey={encodeThemeKey(encodeCustomTheme('#000000', '#000000', '#000000'), '#000000', 'blend', 'rounded', styleKey)}
      gradient={['#000000', '#000000']}
      accent="#000000"
      backgroundImage={null}
      brandFont="default"
      name="Amara Lashes"
      logoUri={null}
      logoFraming={null}
      metaLabels={['LASHES']}
      pillLabels={['LASHES']}
      kicker="LASHES"
      location="Peckham"
      content={{ about: 'Black on black studio.', categories: ['Lashes'], services: [{ name: 'Classic set', minutes: 90, price: 45 }] }}
      full
    />,
  );
}

describe('Branding preview', () => {
  it('uses light ink for text directly on a black content area while cards keep dark ink', () => {
    renderPreview('classic', 'default', {
      about: 'A welcoming studio.',
      categories: ['Lashes'],
      services: [],
      categoryDescriptions: { Lashes: 'Lash treatments for everyone.' },
    }, true, '#000000');
    expect(StyleSheet.flatten(screen.getByText('Services').props['style']).color).toBe('#F2EDEA');
    expect(StyleSheet.flatten(screen.getByText('Lash treatments for everyone.').props['style']).color).toBe('#C9BEB9');
    expect(StyleSheet.flatten(screen.getByText('About').props['style']).color).toBe('#26201E');
  });

  it('keeps text and the accent control visible when every custom colour is black', () => {
    renderAllBlackPreview('classic');
    expect(StyleSheet.flatten(screen.getByText('About').props['style']).color).toBe('#F2EDEA');
    expect(StyleSheet.flatten(screen.getByText('Services').props['style']).color).toBe('#F2EDEA');
    expect(StyleSheet.flatten(screen.getByText('Classic set').props['style']).color).toBe('#F2EDEA');
    // Book is filled with their black exactly as picked, its word in white on
    // it (owner, 2026-12-23: a black accent must not come out grey).
    const book = screen.getAllByText('Book')[0]!;
    expect(StyleSheet.flatten(book.props['style']).color).toBe('#FFFFFF');
    let button = book.parent;
    while (button && !StyleSheet.flatten(button.props['style'])?.backgroundColor) button = button.parent;
    expect(StyleSheet.flatten(button?.props['style']).backgroundColor).toBe('#000000');
  });

  it('keeps Soft Focus deposit tiles and their labels visible with all black branding', () => {
    renderAllBlackPreview('softFocus');
    const deposit = screen.getByText('Deposit');
    expect(StyleSheet.flatten(deposit.props['style']).color).toBe('#FFFFFF');
    let tile = deposit.parent;
    while (tile && !StyleSheet.flatten(tile.props['style'])?.backgroundColor) tile = tile.parent;
    expect(StyleSheet.flatten(tile?.props['style']).backgroundColor).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each([
    { style: 'studio' as const, label: 'CANCELLATION' },
    { style: 'groovy' as const, label: 'late arrival' },
    { style: 'softFocus' as const, label: 'Deposit' },
  ])('keeps the $style policy tile readable on a translucent black card', ({ style, label }) => {
    renderAllBlackPreview(style);
    expect(StyleSheet.flatten(screen.getByText(label).props['style']).color).toBe('#FFFFFF');
  });

  it.each(PAGE_STYLES.map(style => style.key))('renders %s without invalid colours when every branding colour is black', key => {
    const preview = renderAllBlackPreview(key);
    expect(JSON.stringify(preview.toJSON())).not.toMatch(/#(?:NaN|undefined)|rgba?\(NaN/i);
    preview.unmount();
  });

  it('shows their own About and categories, with outline cards instead of their services', () => {
    renderPreview('stripes', 'default', {
      about: 'Soft lash sets from a quiet studio.',
      categories: ['Lash extensions', 'Brows'],
      services: [{ name: 'Classic full set', minutes: 120, price: 65 }, { name: 'Infill', minutes: 45, price: 40.5 }],
    });
    expect(screen.getByText('Soft lash sets from a quiet studio.')).toBeTruthy();
    expect(screen.getByText('Lash extensions')).toBeTruthy();
    expect(screen.queryByText('Classic full set')).toBeNull();
    expect(screen.queryByText('2h · £65')).toBeNull();
  });

  it('shows Glaze’s moodboard and About under the names the provider gave them in Branding → Layout', () => {
    render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'glaze')}
        gradient={['#F6DDE3', '#FCF1F3']}
        accent="#6E1F3F"
        backgroundImage={null}
        brandFont="default"
        name="Amara Lashes"
        logoUri={null}
        logoFraming={null}
        metaLabels={['LASHES']}
        pillLabels={['LASHES']}
        kicker="LASHES"
        location="Peckham"
        rating="5.0"
        sectionTitles={{ portfolio: 'Portfolio', about: 'Hello' }}
      />,
    );
    expect(screen.getByText('Portfolio')).toBeTruthy();
    expect(screen.queryByText('the moodboard')).toBeNull();
    expect(screen.getByText('Hello')).toBeTruthy();
  });

  it.each(PAGE_STYLES.map(style => style.key))('draws the %s profile with the name and every key heading', key => {
    renderPreview(key);
    // Some heroes set the name in two voices; screen readers still hear it whole.
    expect(screen.queryAllByText('Amara Lashes').length + screen.queryAllByLabelText('Amara Lashes').length).toBeGreaterThan(0);
    // Every style names its sections; screen readers hear the plain title.
    for (const title of ['Services', 'Reviews']) {
      expect(screen.queryAllByLabelText(title).length + screen.queryAllByText(title).length).toBeGreaterThan(0);
    }
  });

  it('shows Cover\'s pills, with how they work, instead of the small-caps line', () => {
    renderPreview('cover');
    expect(screen.getByText('HOME STUDIO')).toBeTruthy();
    expect(screen.queryByText('LASHES · PECKHAM')).toBeNull();
  });

  it('shows the small-caps line, without the venue words, on the other styles', () => {
    renderPreview('classic');
    expect(screen.getByText('LASHES · PECKHAM')).toBeTruthy();
    expect(screen.queryByText('HOME STUDIO')).toBeNull();
  });

  it('keeps Classic\'s tabbed About / Policy card', () => {
    renderPreview('classic');
    expect(screen.getByText('About')).toBeTruthy();
    expect(screen.getByText('Policy')).toBeTruthy();
  });
});

describe('Branding preview draws what the profile draws from their details', () => {
  const details = {
    instagram: 'amara.lashes',
    yearsExperience: '6',
    businessType: 'home_based' as const,
    slotsText: 'New slots drop on the 5th at 9am',
    policyRows: [
      { icon: 'card-outline' as const, label: 'Deposit', value: '£15 required' },
      { icon: 'time-outline' as const, label: 'Cancellation', value: '48 notice' },
    ],
    contact: { location: 'Peckham', locationMapUrl: null, phone: '', whatsapp: '', email: '', instagram: 'amara.lashes', website: '', tiktok: '' },
  };
  const menu = {
    about: 'Lash studio in Peckham.',
    categories: ['Full Sets', 'Infills', 'Brows'],
    services: [{ name: 'Classic set', minutes: 90, price: 45 }],
    servicesByCategory: {
      'Full Sets': [{ name: 'Classic set', minutes: 90, price: 45 }, { name: 'Hybrid set', minutes: 105, price: 55 }],
      Infills: [{ name: 'Infill', minutes: 60, price: 35 }],
      Brows: [{ name: 'Lamination', minutes: 45, price: 40 }],
    },
    serviceTypes: ['LASHES', 'BROWS'],
    categoryTypes: { 'Full Sets': 'LASHES', Infills: 'LASHES', Brows: 'BROWS' },
  };
  function renderWithDetails(styleKey: (typeof PAGE_STYLES)[number]['key'], openingHours: WeeklyOpeningHoursDay[] | null = null) {
    return render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', styleKey)}
        gradient={['#4A2C20', '#F5F1EC']}
        accent="#4A2C1E"
        backgroundImage={null}
        brandFont="default"
        name="Amara Lashes"
        logoUri={null}
        logoFraming={null}
        metaLabels={['LASHES', 'PECKHAM']}
        pillLabels={['PECKHAM']}
        kicker="LASHES"
        location="Peckham"
        content={menu}
        rating="5.0"
        details={details}
        openingHours={openingHours}
      />,
    );
  }

  it('shows their years and the slots pill in their own words', () => {
    renderWithDetails('glossy');
    expect(screen.getByText('6 years experience')).toBeTruthy();
    expect(screen.getByText('New slots drop on the 5th at 9am')).toBeTruthy();
  });

  it('shows their own policy lines, not the blank headings', () => {
    renderWithDetails('glossy');
    expect(screen.getByText('£15 required')).toBeTruthy();
    expect(screen.queryByText('Late arrival')).toBeNull();
  });

  it('switches between their types, with each type\'s count and only its categories', () => {
    renderWithDetails('glossy');
    expect(screen.getByText('LASHES  3')).toBeTruthy();
    expect(screen.getByText('BROWS  1')).toBeTruthy();
    expect(screen.getByText('Infills')).toBeTruthy();
    expect(screen.queryByText('Brows')).toBeNull();
    fireEvent.press(screen.getByText('BROWS  1'));
    expect(screen.getByText('Brows')).toBeTruthy();
    expect(screen.queryByText('Infills')).toBeNull();
  });

  it('puts their own About in a top that carries it, not bars', () => {
    renderWithDetails('arch');
    expect(screen.getByText('Lash studio in Peckham.')).toBeTruthy();
  });

  const week: WeeklyOpeningHoursDay[] = [
    { dayOfWeek: 1, label: 'Monday', isOpen: true, hours: '9:00am - 5:00pm' },
    { dayOfWeek: 0, label: 'Sunday', isOpen: false, hours: null },
  ];

  it('ends on their hours and ways in, in the style\'s own form', () => {
    renderWithDetails('glossy', week);
    expect(screen.getByTestId('preview-block-hoursContact')).toBeTruthy();
    expect(screen.getAllByText(/9:00am/i).length).toBeGreaterThan(0);
    screen.unmount();
    // Mosaic: its own tables, the days in short.
    renderWithDetails('mosaic', week);
    expect(screen.getAllByText(/^MON/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/amara\.lashes/).length).toBeGreaterThan(0);
  });

  it('draws the style\'s own About: Signpost\'s band, Plush signed off', () => {
    renderWithDetails('signpost');
    expect(screen.getByText(tr('discover.page.meetYourArtist').toUpperCase())).toBeTruthy();
    screen.unmount();
    renderWithDetails('plush');
    expect(screen.getByText(tr('discover.page.plushYours', { name: 'Amara' }))).toBeTruthy();
  });

  it('ends Bulletin on its thank-you, as the page does', () => {
    renderWithDetails('bulletin');
    expect(screen.getByText(tr('discover.page.bulletinThankYou').toUpperCase())).toBeTruthy();
  });

  it('shows the blank policy headings when they have none yet', () => {
    renderPreview('glossy');
    expect(screen.getByText('Late arrival')).toBeTruthy();
    expect(screen.getByText('Stay updated')).toBeTruthy();
  });
});

describe('hero layouts', () => {
  it('puts the name at the top of Arch, with the welcome, the area and "Meet"', () => {
    renderPreview('arch');
    expect(screen.getByText('WELCOME TO MY BOOKING PAGE')).toBeTruthy();
    expect(screen.getByText('Located in Peckham')).toBeTruthy();
    expect(screen.getByText('Meet')).toBeTruthy();
    expect(screen.getByText('Amara')).toBeTruthy();
  });

  it('sets Framed\'s welcome beside the logo', () => {
    renderPreview('framed');
    expect(screen.getByText('WELCOME TO')).toBeTruthy();
    expect(screen.getByText('located in')).toBeTruthy();
  });

  it('puts a small logo above the name on Cover, as on Classic', () => {
    renderPreview('cover');
    expect(screen.getByText('AL')).toBeTruthy();
    screen.unmount();
    renderPreview('classic');
    expect(screen.getByText('AL')).toBeTruthy();
  });

  it('prints what they do above the name on Spa', () => {
    renderPreview('spa');
    expect(screen.getByText('LASHES')).toBeTruthy();
  });
});

describe('the 2026-11-14 heroes', () => {
  it('splits Editorial\'s name into a light word and bold caps with a full stop', () => {
    renderPreview('editorial');
    expect(screen.getByText('Amara')).toBeTruthy();
    expect(screen.getByText('LASHES.')).toBeTruthy();
  });

  it('puts Heritage\'s name round a seal, with what they do and their area under it', () => {
    renderPreview('heritage');
    expect(screen.getByLabelText('Amara Lashes')).toBeTruthy();
    expect(screen.getByText('Lashes')).toBeTruthy();
    // Under the seal as text, not curved round its foot.
    expect(screen.getByText('PECKHAM')).toBeTruthy();
  });

  it('welcomes on Duet\'s card without repeating what they do', () => {
    renderPreview('duet');
    expect(screen.getByText('HEY GORGEOUS, WELCOME TO')).toBeTruthy();
    expect(screen.getByText('Amara')).toBeTruthy();
    // Only in the name's caps: Additional Information lists it as Category.
    expect(screen.getAllByText('LASHES')).toHaveLength(1);
    expect(screen.queryByText('YOUR ARTIST')).toBeNull();
    // The slots pill sits inside the card.
    expect(screen.getByText('Stay updated')).toBeTruthy();
    expect(screen.getByText('PECKHAM')).toBeTruthy();
  });

  it('puts Groovy\'s name on a pill beside a rating starburst and tag stickers', () => {
    renderPreview('groovy');
    expect(screen.getByLabelText('Rated 5.0')).toBeTruthy();
    expect(screen.getByText('amara lashes')).toBeTruthy();
    expect(screen.getByText('PECKHAM')).toBeTruthy();
  });

  it('shows a new provider no rating sticker rather than a made-up one', () => {
    render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'groovy')}
        gradient={['#4A2C20', '#F5F1EC']} accent="#4A2C1E" backgroundImage={null} brandFont="default"
        name="Amara Lashes" logoUri={null} logoFraming={null} metaLabels={[]} pillLabels={[]} kicker="LASHES" location="Peckham"
        rating="0"
      />,
    );
    expect(screen.queryByLabelText(/^Rated /)).toBeNull();
  });

  it('in Info Reg, shows every category as the profile\'s pills, and switches services on tap', () => {
    renderPreview('stripes', 'default', {
      about: '',
      categories: ['Lashes', 'Brows', 'Lash lifts and tints'],
      services: [{ name: 'Classic set', minutes: 90, price: 45 }],
      servicesByCategory: {
        Lashes: [{ name: 'Classic set', minutes: 90, price: 45 }],
        Brows: [{ name: 'Brow lamination', minutes: 45, price: 35 }],
        'Lash lifts and tints': [{ name: 'Lift', minutes: 60, price: 40 }],
      },
    }, true);
    expect(screen.getByText('Lash lifts and tints')).toBeTruthy();
    expect(screen.getByText('Classic set')).toBeTruthy();
    fireEvent.press(screen.getByText('Brows'));
    expect(screen.getByText('Brow lamination')).toBeTruthy();
  });

  it('leaves Gallery without a placard or wall labels', () => {
    renderPreview('gallery');
    expect(screen.queryByText('NO. 01 · THE ARTIST')).toBeNull();
    expect(screen.queryByText('ON VIEW')).toBeNull();
    expect(screen.queryByText('VISITOR BOOK')).toBeNull();
    expect(screen.getByText('Lashes.')).toBeTruthy();
  });

  it('keeps Apothecary\'s hero simple: the name, no prescription pad', () => {
    renderPreview('apothecary');
    expect(screen.getByText('Amara Lashes')).toBeTruthy();
    expect(screen.queryByText('℞')).toBeNull();
    expect(screen.queryByText('PRESCRIPTION')).toBeNull();
    expect(screen.queryByText('PRACTITIONER')).toBeNull();
  });

  // Owner, 2026-12-24: the Business Name Font shows on every style. A style
  // keeps its own lettering on Classic and takes any other picked font.
  it('sets the name in the style\'s own font on Classic, and in the Branding font once one is picked', () => {
    renderPreview('groovy', 'great-vibes');
    expect(screen.getByText('amara lashes')).toBeTruthy();
    renderPreview('apothecary', 'default');
    expect(StyleSheet.flatten(screen.getAllByText('Amara Lashes')[0]!.props['style']).fontFamily).toBe('MarcellusSC-Regular');
    renderPreview('apothecary', 'great-vibes');
    expect(StyleSheet.flatten(screen.getAllByText('Amara Lashes')[0]!.props['style']).fontFamily).toBe('GreatVibes_400Regular');
  });

});

describe('the 2026-11-15 templates', () => {
  it('puts Snapshot\'s name in caps on its colour block, with the area and square tags under it', () => {
    renderPreview('snapshot');
    expect(screen.getByText('AMARA LASHES')).toBeTruthy();
    expect(screen.getByText('PECKHAM')).toBeTruthy();
    expect(screen.getByText('LASHES')).toBeTruthy();
    expect(screen.getByText('THE SERVICES')).toBeTruthy();
  });

  it('signs the whole name beside Signature\'s logo, with no WELCOME TO', () => {
    renderPreview('signature');
    expect(screen.queryByText('WELCOME TO')).toBeNull();
    expect(screen.getByLabelText('Amara Lashes')).toBeTruthy();
    expect(screen.getByText('The Services')).toBeTruthy();
    expect(screen.getByText('03')).toBeTruthy();
  });

  it('puts Quiet\'s name on its band with the area above it', () => {
    renderPreview('quiet');
    expect(screen.getByText('AMARA LASHES')).toBeTruthy();
    expect(screen.getByText('PECKHAM')).toBeTruthy();
  });

  it.each(CUSTOM_LAYOUTS.map(layout => layout.key))('draws a Custom %s page in the picked fonts', layout => {
    const caps = layout === 'banner';
    render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'custom', 'melt', { ...DEFAULT_CUSTOM_CHOICES, ...LAYOUT_PARTS[layout], layout, heading: 'gilda', text: 'castoro', headingStyle: caps ? 'caps' : 'typed' })}
        gradient={['#4A2C20', '#F5F1EC']}
        accent="#4A2C1E"
        backgroundImage={null}
        brandFont="italiana"
        name="Amara Lashes"
        logoUri={null}
        logoFraming={null}
        metaLabels={['LASHES', 'PECKHAM']}
        pillLabels={['LASHES', 'PECKHAM']}
        kicker="LASHES"
        location="Peckham"
        content={{ about: 'Soft lash sets.', categories: ['Lashes'], services: [{ name: 'Classic set', minutes: 120, price: 65 }] }}
        rating="5.0"
        // Services only list in the full preview (Info Reg's); Branding's shows outline cards.
        full
      />,
    );
    expect(StyleSheet.flatten(screen.getByText('Amara Lashes').props["style"]).fontFamily).toBe('Italiana_400Regular');
    const heading = screen.getByText(caps ? 'SERVICES' : 'Services');
    expect(StyleSheet.flatten(heading.props["style"]).fontFamily).toBe('GildaDisplay-Regular');
    expect(StyleSheet.flatten(screen.getByText('Soft lash sets.').props["style"]).fontFamily).toBe('Castoro-Regular');
    expect(StyleSheet.flatten(screen.getByText('Classic set').props["style"]).fontFamily).toBe('Castoro-Regular');
  });

  it.each(CUSTOM_PARTS.flatMap(part => part.options.map(option => [part.key, option.key] as const)))(
    'draws a Custom page with %s set to %s',
    (part, value) => {
      render(
        <ProfileStylePreview
          themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'custom', 'melt', withPart(DEFAULT_CUSTOM_CHOICES, part, value))}
          gradient={['#4A2C20', '#F5F1EC']}
          accent="#4A2C1E"
          backgroundImage={null}
          brandFont="italiana"
          name="Amara Lashes"
          logoUri={null}
          logoFraming={null}
          metaLabels={['LASHES', 'PECKHAM']}
          pillLabels={['LASHES', 'PECKHAM']}
          kicker="LASHES"
          location="Peckham"
          content={{ about: 'Soft lash sets.', categories: ['Lashes'], services: [{ name: 'Classic set', minutes: 120, price: 65 }] }}
          rating="5.0"
          full
        />,
      );
      // Some tops write the name in capitals (Hibiscus), so match either case.
      // Some letter it across lines (Object, Chrome, Poster) and carry the
      // whole name as the header's label instead.
      expect(screen.queryAllByText(/^amara lashes$/i).length + screen.queryAllByLabelText('Amara Lashes').length).toBeGreaterThan(0);
      expect(screen.getByText('Soft lash sets.')).toBeTruthy();
    },
  );

  it('outlines each part on Tap Your Page and says which one was tapped', () => {
    const onPress = jest.fn();
    render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'custom', 'melt', DEFAULT_CUSTOM_CHOICES)}
        gradient={['#4A2C20', '#F5F1EC']}
        accent="#4A2C1E"
        backgroundImage={null}
        brandFont="italiana"
        name="Amara Lashes"
        logoUri={null}
        logoFraming={null}
        metaLabels={['LASHES', 'PECKHAM']}
        pillLabels={['LASHES', 'PECKHAM']}
        kicker="LASHES"
        location="Peckham"
        rating="5.0"
        editParts={{ active: 'top', onPress, accent: '#4A2C1E' }}
      />,
    );
    for (const label of ['Top', 'Sections', 'Policies', 'Headings', 'Services']) {
      expect(screen.getByLabelText(`${label}. Tap to change`)).toBeTruthy();
    }
    fireEvent.press(screen.getByLabelText('Policies. Tap to change'));
    expect(onPress).toHaveBeenCalledWith('policies');
  });
});

describe('the portfolio and pinned bar, as on the profile', () => {
  const at = (label: string) => JSON.stringify(screen.toJSON()).indexOf(`"accessibilityLabel":"${label}"`);

  it('puts Posy\'s portfolio first, before About, as its "work first" page does', () => {
    renderPreview('posy');
    expect(at('Portfolio')).toBeGreaterThan(-1);
    expect(at('Portfolio')).toBeLessThan(at('About'));
  });

  it('keeps every other style\'s portfolio after Reviews', () => {
    renderPreview('pure');
    expect(at('Portfolio')).toBeGreaterThan(at('Reviews'));
  });

  it('shows sample photo shapes when no portfolio is supplied, and none in a full preview', () => {
    renderPreview('posy');
    expect(screen.getAllByLabelText(/^Portfolio photo/).length).toBeGreaterThan(0);
    screen.unmount();
    renderPreview('posy', 'default', undefined, true);
    expect(screen.queryAllByLabelText(/^Portfolio photo/)).toHaveLength(0);
  });

  // On a phone, Yoga stretches a row's tiles to the row's height, which starts
  // at 0, and ignores their aspectRatio: the arches drew 0pt tall and the
  // portfolio vanished (the browser sizes them either way). The row must not
  // stretch them.
  it.each(['posy', 'retreat', 'storefront', 'parlour'] as const)('keeps %s\'s portfolio photos from collapsing on a phone', key => {
    renderPreview(key);
    const tile = screen.getAllByLabelText(/^Portfolio photo/)[0]!;
    expect(StyleSheet.flatten(tile.props['style']).aspectRatio).toBeGreaterThan(0);
    let row = tile.parent;
    while (row && StyleSheet.flatten(row.props['style'])?.flexWrap !== 'wrap') row = row.parent;
    expect(row).toBeTruthy();
    expect(StyleSheet.flatten(row!.props['style']).alignItems).toBe('flex-start');
  });

  it('does not show sample portfolio photos when the provider has no work photos', () => {
    render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'posy')}
        gradient={['#4A2C20', '#F5F1EC']} accent="#4A2C1E" backgroundImage={null} brandFont="default"
        name="Amara Lashes" logoUri={null} logoFraming={null} metaLabels={[]} pillLabels={[]} kicker="LASHES" location="Peckham"
        portfolio={[]}
      />,
    );
    expect(screen.queryAllByLabelText(/^Portfolio photo/)).toHaveLength(0);
  });

  it('shows Retreat work photos in its portfolio section', () => {
    const workPhoto = {
      id: 'retreat-work-photo', image_url: 'https://example.com/work.jpg', aspect_ratio: 1,
      caption: 'Finished work',
    } as DbPortfolioItem;
    render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'retreat')}
        gradient={['#4A2C20', '#F5F1EC']} accent="#4A2C1E" backgroundImage={null} brandFont="default"
        name="Amara Lashes" logoUri={null} logoFraming={null} metaLabels={[]} pillLabels={[]} kicker="LASHES" location="Peckham"
        portfolio={[workPhoto]}
      />,
    );
    expect(screen.getByLabelText('Finished work')).toBeTruthy();
  });

  it('pins Riviera\'s Book bar starting on their cheapest service, its price and length, without the business name', () => {
    renderPreview('riviera', 'default', {
      about: '',
      categories: ['Lashes'],
      services: [{ name: 'Full set', minutes: 120, price: 65 }, { name: 'Infill', minutes: 45, price: 40.5 }],
    });
    expect(screen.getByText('Infill')).toBeTruthy();
    expect(screen.getByText(/^£40\.50 · /)).toBeTruthy();
    screen.unmount();
    renderPreview('pure');
    expect(screen.queryByText(/^From £/)).toBeNull();
  });
});

describe('Poster, Hibiscus and Storefront in the full preview (owner, 2026-11-19)', () => {
  it.each(['poster', 'hibiscus', 'storefront'] as const)('draws %s with a hero photo, its services and their names', key => {
    render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', key)}
        gradient={['#410C20', '#6A1D36']}
        accent="#9B315F"
        backgroundImage={null}
        brandFont="default"
        name="Amara Lashes"
        logoUri={null}
        logoFraming={null}
        metaLabels={['LASHES']}
        pillLabels={['LASHES']}
        kicker="LASHES"
        location="Peckham"
        photoUris={['https://example.com/a.jpg']}
        content={{
          about: 'Soft lash sets.',
          categories: ['Lashes'],
          services: [{ name: 'Classic full set', minutes: 120, price: 65, imageUri: 'https://example.com/s.jpg' }],
        }}
        rating="5.0"
        full
      />,
    );
    expect(screen.getAllByLabelText('Amara Lashes').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/classic full set/i).length).toBeGreaterThan(0);
  });
});

describe('policy pictures in the Branding preview', () => {
  const renderWithPolicyPages = (policyPages?: readonly string[]) => render(
    <ProfileStylePreview
      // Bow on the default Melt in look: full-size pages after the services.
      themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'bow')}
      gradient={['#4A2C20', '#F5F1EC']}
      accent="#4A2C1E"
      backgroundImage={null}
      brandFont="default"
      name="Amara Lashes"
      logoUri={null}
      logoFraming={null}
      metaLabels={['LASHES']}
      pillLabels={['LASHES']}
      kicker="LASHES"
      location="Peckham"
      rating="5.0"
      policyPages={policyPages}
    />,
  );

  // Two blank sample pages drew a screen and a half of plain beige between
  // the services and the portfolio (owner, TestFlight 2026-11-29). The profile
  // shows no section without pictures, so the preview doesn't either.
  it('leaves the section out when they have no policy pictures, as the profile does', () => {
    renderWithPolicyPages([]);
    expect(screen.queryAllByLabelText(/^Policy page/).length).toBe(0);
  });

  it('shows their own policy pictures when they have some', () => {
    renderWithPolicyPages(['https://example.com/policy.jpg']);
    expect(screen.getAllByLabelText(/^Policy page/).length).toBe(1);
  });
});

describe('the Preview shows the photos they picked (owner, 2026-12-24)', () => {
  const portfolio = ['a', 'b', 'c', 'd'].map(id => ({ id: `${id}${id}${id}${id}${id}${id}${id}${id}-0000-4000-8000-000000000000`, image_url: `https://example.com/${id}.jpg` })) as unknown as DbPortfolioItem[];
  const renderWith = (key: 'afterglow' | 'afterDark' | 'zebra', photoPicks: React.ComponentProps<typeof ProfileStylePreview>['photoPicks']) => render(
    <ProfileStylePreview
      themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', key)}
      gradient={['#4A2C20', '#F5F1EC']}
      accent="#4A2C1E"
      backgroundImage={null}
      brandFont="default"
      name="Amara Lashes"
      logoUri={null}
      logoFraming={null}
      portraitUri="https://example.com/me.jpg"
      metaLabels={['LASHES']}
      pillLabels={['LASHES']}
      kicker="LASHES"
      location="Peckham"
      content={{ about: 'Soft lash sets.', categories: ['Lashes'], services: [] }}
      details={{ instagram: 'amara.lashes', yearsExperience: null, businessType: null, slotsText: '', policyRows: [], contact: { location: 'Peckham', locationMapUrl: null, phone: '', whatsapp: '', email: '', instagram: 'amara.lashes', website: '', tiktok: '' } }}
      rating="5.0"
      portfolio={portfolio}
      photoPicks={photoPicks}
    />,
  );

  it('draws Afterglow\'s About with A photo of you, as the page does', () => {
    renderWith('afterglow', null);
    expect(screen.UNSAFE_getByType(AfterglowAbout).props['uri']).toBe('https://example.com/me.jpg');
  });

  it('puts the photos picked for After Dark\'s About and policies where the page puts them', () => {
    renderWith('afterDark', { about: [portfolio[2]!.id, portfolio[3]!.id], policies: [portfolio[3]!.id] });
    expect(screen.UNSAFE_getByType(AfterDarkAbout).props['photos']).toEqual(['https://example.com/c.jpg', 'https://example.com/d.jpg']);
    expect(screen.UNSAFE_getByType(AfterDarkBackdrop).props['uri']).toBe('https://example.com/d.jpg');
  });

  it('puts the photo picked for Tag me in the thank-you', () => {
    renderWith('zebra', { tagMe: [portfolio[3]!.id] });
    expect(screen.UNSAFE_getByType(ZebraThankYou).props['photoUri']).toBe('https://example.com/d.jpg');
  });
});

describe('Billboard\'s services in the Preview (owner, 2026-12-24)', () => {
  const renderBillboard = (imageUri: string | null) => render(
    <ProfileStylePreview
      themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'billboard')}
      gradient={['#4A2C20', '#F5F1EC']}
      accent="#4A2C1E"
      backgroundImage={null}
      brandFont="default"
      name="Amara Lashes"
      logoUri={null}
      logoFraming={null}
      metaLabels={['LASHES']}
      pillLabels={['LASHES']}
      kicker="LASHES"
      location="Peckham"
      content={{ about: '', categories: ['Full Sets', 'Infills'], services: [{ name: 'Classic full set', minutes: 90, price: 55, imageUri }, { name: 'Hybrid full set', minutes: 105, price: 65, imageUri: null }] }}
      rating="5.0"
    />,
  );

  it('draws the page\'s square tabs and a poster under a service with a photo', () => {
    renderBillboard('https://example.com/s.jpg');
    expect(screen.UNSAFE_getByType(BillboardTabs).props['categories']).toEqual(['Full Sets', 'Infills']);
    // Only the first service has a photo, so only it has a poster, as on the page.
    expect(screen.getAllByTestId('billboard-poster')).toHaveLength(1);
  });

  it('draws no poster when their services have no photos', () => {
    renderBillboard(null);
    expect(screen.queryAllByTestId('billboard-poster')).toHaveLength(0);
  });
});

// Owner, 2026-12-24: "ensure accuracy in custom as well when designs are
// chosen, ensure services section is accurate". Branding's preview drew Shop
// Menu (Maison's services, and Custom's) as plain photo rows with a round
// Book, and Mosaic's square BOOK as a rounded pill.
describe('Custom service parts drawn as on the profile', () => {
  function renderCustomServices(value: 'maison' | 'mosaic') {
    return render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'custom', 'melt', withPart(DEFAULT_CUSTOM_CHOICES, 'services', value))}
        gradient={['#4A2C20', '#F5F1EC']}
        accent="#4A2C1E"
        backgroundImage={null}
        brandFont="default"
        name="Amara Lashes"
        logoUri={null}
        logoFraming={null}
        metaLabels={['LASHES']}
        pillLabels={['LASHES']}
        kicker="LASHES"
        location="Peckham"
        content={{
          about: 'Soft lash sets.',
          categories: ['Lashes', 'Brows'],
          services: [{ name: 'Classic set', minutes: 120, price: 65 }],
          servicesByCategory: {
            Lashes: [{ name: 'Classic set', minutes: 120, price: 65 }],
            Brows: [{ name: 'Brow lamination', minutes: 45, price: 40 }],
          },
        }}
        rating="5.0"
        full
      />,
    );
  }

  it('draws Shop Menu with a photo card for each group, the name in Maison serif and a square BOOK', () => {
    renderCustomServices('maison');
    expect(screen.getByLabelText(/^Lashes, /)).toBeTruthy();
    expect(screen.getByLabelText(/^Brows, /)).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('Classic set').props['style']).fontFamily).toBe('CormorantGaramond-Light');
    const book = screen.getAllByText(tr('discover.page.book').toUpperCase())[0]!;
    expect(StyleSheet.flatten(book.props['style']).fontFamily).toBe('TenorSans_400Regular');
  });

  it("draws Numbered Tiles' BOOK small and square in heavy capitals", () => {
    renderCustomServices('mosaic');
    const book = screen.getAllByText(tr('discover.page.book').toUpperCase())[0]!;
    expect(StyleSheet.flatten(book.props['style']).fontFamily).toBe('Montserrat-ExtraBold');
  });
});
