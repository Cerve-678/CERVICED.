import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import {
  ZebraAbout, ZebraBoxes, ZebraHero, ZebraHoursRun, ZebraPrep, ZebraQuestions, ZebraThankYou, ZebraTitle,
  zebraColours, zebraHeavySize, zebraName, zebraScriptSize,
} from '../features/providers/heroes/ZebraHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { heroTopPadding, HERO_GAP_UNDER_BUTTONS } from '../features/providers/page/heroTopPadding';

const PAPER = zebraColours('#141312', '#ECEAE7');

describe('Zebra (owner, 2026-12-17, after the greige esthetician Acuity pages with zebra print)', () => {
  it('has its own top, titles, policies, rows and Book, used by no other fixed style', () => {
    const style = getPageStyle('zebra');
    const own = { hero: 'zebraTop', heading: 'zebraScript', policies: 'zebraBoxes', serviceLayout: 'zebraRows', buttonShape: 'zebraArrow' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'zebra')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(style.aboutInHero).toBe(false);
    expect(style.shortLineBoxes).toBe(true);
    expect(PAGE_STYLES.filter(s => s.zebraPage).map(s => s.key)).toEqual(['zebra']);
    expect(heroPhotoPickLimit(style)).toBe(0);
    expect(policiesBringOwnSurface(style)).toBe(true);
    expect(serviceCardSurface(style, { card: '#F7F6F4', accent: '#141312', sheet: '#ECEAE7' })).toMatchObject({ borderWidth: 1, borderColor: '#141312', borderRadius: 4 });
  });

  it('opens greige with a near-black ink, as the page it is after', () => {
    expect(getPageStyle('zebra').ownColours).toEqual({ backdrop: '#ECEAE7', card: '#F7F6F4', accent: '#141312', sheet: '#ECEAE7' });
  });

  it('runs About, hours and contact, policies, their lists, then services, as the mockup', () => {
    expect(resolveBlockOrder(null, getPageStyle('zebra')).slice(0, 5)).toEqual(['about', 'hoursContact', 'policies', 'ownSections', 'services']);
  });

  it('starts its print a gap under the back and share buttons', () => {
    expect(heroTopPadding('zebraTop', false, 103)).toBe(103 + HERO_GAP_UNDER_BUTTONS);
  });

  it('puts the first word in heavy capitals and the rest in the script', () => {
    expect(zebraName('Skin by Ife')).toEqual({ heavy: 'Skin', script: 'by Ife' });
    expect(zebraName('Ife')).toEqual({ heavy: 'Ife', script: '' });
  });

  it('sizes the name to the card, within limits', () => {
    expect(zebraHeavySize('SKIN', 0)).toBe(74);
    expect(zebraHeavySize('SKIN', 266)).toBe(74);
    expect(zebraHeavySize('EXTRAORDINARILY', 266)).toBe(30);
    expect(zebraScriptSize('by Ife', 266)).toBe(50);
    expect(zebraScriptSize('Aesthetics and Skin Studio', 266)).toBeLessThan(50);
  });

  it('keeps the tags and words readable on paper and on a dark page, whatever their colour', () => {
    for (const [accent, page] of [['#141312', '#ECEAE7'], ['#F2E6C8', '#ECEAE7'], ['#8E2F45', '#ECEAE7'], ['#141312', '#171615']] as const) {
      const colours = zebraColours(accent, page);
      expect(contrastRatio(colours.tag, colours.card)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.onTag, colours.tag)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.soft, colours.card)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('sets the card: welcome tag, the heavy word, the script, where they are, and reads the whole name', () => {
    const hero = render(<ZebraHero name="Skin by Ife" location="Leeds, West Yorkshire" accent="#141312" page="#ECEAE7" tick={null} details={null} pickedNameStyle={null} />);
    expect(hero.getByText('WELCOME TO MY BOOKING PAGE')).toBeTruthy();
    expect(hero.getByText('SKIN')).toBeTruthy();
    expect(hero.getByText('by Ife')).toBeTruthy();
    expect(hero.getByText('Leeds, West Yorkshire')).toBeTruthy();
    expect(hero.getByLabelText('Skin by Ife')).toBeTruthy();
  });

  it('titles in the script, Services in heavy capitals, a renamed section in its own words', () => {
    expect(render(<ZebraTitle section="policies" custom={null} title="Policies" ink="#141312" />).getByText('Booking Policies')).toBeTruthy();
    expect(render(<ZebraTitle section="services" custom={null} title="Services" ink="#141312" />).getByText('BOOK YOUR SERVICE')).toBeTruthy();
    expect(render(<ZebraTitle section="faq" custom="Ask me" title="Ask me" ink="#141312" />).getByText('Ask me')).toBeTruthy();
  });

  it('meets them beside their portrait, and takes the row with none', () => {
    const about = render(<ZebraAbout uri="me" name="Skin by Ife" kicker="Facials" colours={PAPER}><Text>Hi, I'm Ife.</Text></ZebraAbout>);
    expect(about.getByText('MEET YOUR')).toBeTruthy();
    expect(about.getByText('Facial Artist')).toBeTruthy();
    expect(about.getByLabelText('Photo of Skin by Ife')).toBeTruthy();
    const alone = render(<ZebraAbout uri={null} name="Ife" kicker="" colours={PAPER}><></></ZebraAbout>);
    expect(alone.queryByLabelText('Photo of Ife')).toBeNull();
  });

  it('puts open hours on a tag and a closed day outlined', () => {
    expect(render(<ZebraHoursRun days="Mon – Wed" hours="10:00am – 6:00pm" colours={PAPER} />).getByText('10:00AM – 6:00PM')).toBeTruthy();
    const closed = render(<ZebraHoursRun days="Sunday" hours={null} colours={PAPER} />);
    expect(closed.getByText('CLOSED')).toHaveStyle({ color: PAPER.ink });
    expect(closed.getByText('SUNDAY')).toBeTruthy();
  });

  it('keeps every policy and every line of their list in boxes', () => {
    const boxes = render(
      <ZebraBoxes
        rows={[
          { label: 'Deposit', value: '£20 when you book', icon: 'card-outline' },
          { label: 'Late', value: '15 minutes grace', icon: 'time-outline', notes: ['After that we may rebook'] },
          { label: 'Cancelling', value: '24 hours notice', icon: 'close-outline' },
        ]}
        colours={PAPER}
      />,
    );
    for (const label of ['DEPOSIT', 'LATE', 'CANCELLING']) expect(boxes.getByText(label)).toBeTruthy();
    expect(boxes.getByText('After that we may rebook')).toBeTruthy();
    const prep = render(<ZebraPrep items={['Arrive bare-faced', 'No retinol for 3 days']} colours={PAPER} />);
    expect(prep.getByText('No retinol for 3 days')).toBeTruthy();
  });

  it('opens the first question, and opens another on a tap', () => {
    const items = [{ question: 'Can I wear make-up?', answer: 'Come bare-faced if you can.' }, { question: 'How often?', answer: 'Every four to six weeks.' }];
    const list = render(<ZebraQuestions items={items} colours={PAPER} />);
    expect(list.getByText('Come bare-faced if you can.')).toBeTruthy();
    expect(list.queryByText('Every four to six weeks.')).toBeNull();
    fireEvent.press(list.getByText('How often?'));
    expect(list.getByText('Every four to six weeks.')).toBeTruthy();
    expect(list.queryByText('Come bare-faced if you can.')).toBeNull();
  });

  it('thanks them, and asks to be tagged only with an Instagram', () => {
    const onInstagram = jest.fn();
    const thanks = render(<ZebraThankYou photoUri="a" handle="skinbyife" colours={PAPER} onInstagram={onInstagram} />);
    expect(thanks.getByText('THANK YOU')).toBeTruthy();
    expect(thanks.getByText('for booking with me')).toBeTruthy();
    fireEvent.press(thanks.getByLabelText('Instagram: @skinbyife'));
    expect(onInstagram).toHaveBeenCalled();
    expect(render(<ZebraThankYou photoUri={null} handle="" colours={PAPER} onInstagram={onInstagram} />).queryByText('SHARE YOUR GLOW AND TAG ME')).toBeNull();
  });
});
