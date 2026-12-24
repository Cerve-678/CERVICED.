import { readFileSync } from 'fs';
import { join } from 'path';
import {
  CUSTOM_SERVICE_LAYOUTS,
  DEFAULT_CUSTOM_CHOICES,
  customPageStyle,
  encodeCustomChoices,
  parseCustomChoices,
  withPart,
} from '../constants/customPageStyle';
import { serviceCardSurface } from '../features/providers/ProfilePageStyle';

const page = join(__dirname, '..', 'features', 'providers', 'page');
const list = readFileSync(join(page, 'ProviderPageServices.tsx'), 'utf8');
const deck = readFileSync(join(page, 'ServiceDeck.tsx'), 'utf8');
const preview = readFileSync(join(__dirname, '..', 'features', 'providers', 'ProfileStylePreview.tsx'), 'utf8');

describe('Card Deck and Letter Board services in Custom (owner, 2026-12-13: "add 8 and 10 from service looks to custom")', () => {
  it('offers both under Services, and keeps Table as it was', () => {
    const keys = CUSTOM_SERVICE_LAYOUTS.map(o => o.key);
    expect(keys).toEqual(expect.arrayContaining(['deck', 'letterBoard', 'table']));
    const table = customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'table'));
    expect(table.serviceLayout).toBe('priceTable');
    expect(table.buttonShape).toBe('textLink');
  });

  it('Card Deck lays services out as a deck, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'deck');
    expect(customPageStyle(choices).serviceLayout).toBe('deck');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Letter Board lays services out on the board with a text-link Book, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'letterBoard');
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe('letterBoard');
    expect(style.buttonShape).toBe('textLink');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it("the deck's top card is solid, so the cards tilted behind it don't show through, whatever surface Custom picked", () => {
    const style = customPageStyle({ ...withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'deck'), surface: 'open' });
    expect(serviceCardSurface(style, { card: 'rgba(255,255,255,0.5)', accent: '#8C4A50', sheet: '#F6F1EC' })).toMatchObject({
      backgroundColor: '#F6F1EC',
    });
  });

  it("the board's lines have no card or rule of their own", () => {
    const style = customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'letterBoard'));
    const surface = serviceCardSurface(style, { card: '#FFFFFF', accent: '#8C4A50', sheet: '#F6F1EC' });
    expect(surface).toMatchObject({ backgroundColor: 'transparent', borderWidth: 0 });
    expect(surface).not.toHaveProperty('borderBottomWidth');
  });

  it('the deck shows one card at a time and turns round past either end', () => {
    expect(list).toContain('renderServiceCard(services[deckIndex]!, deckIndex)');
    expect(deck).toContain('onTurn((index + step + count) % count)');
  });

  it('the deck swipes: a sideways drag throws the top card, an up-or-down drag still scrolls the page (owner, 2026-12-13: "bigger and swipeable, like a swipe stack fan")', () => {
    expect(deck).toContain('Gesture.Pan()');
    expect(deck).toContain('.activeOffsetX([-12, 12])');
    expect(deck).toContain('.failOffsetY([-12, 12])');
    expect(deck).toContain('touchAction="pan-y"');
    // Left brings the next card, right the one before.
    expect(deck).toContain('const step: Step = e.translationX < 0 ? 1 : -1;');
    // The arrows throw it too, rather than swapping it in place.
    expect(deck).toContain('throwTop.current ? throwTop.current(step) : turn(step)');
  });

  it('no flash swiping through (owner, 2026-12-13): the next card is in place the moment one is let go, and the thrown one flies on over it', () => {
    // Turns on release, not once the card has gone.
    expect(deck).toMatch(/launch\(step\);\s*runOnJS\(onThrown\)\(step\);/);
    // The thrown card is kept, keyed by its place, so it isn't drawn again.
    expect(deck).toContain('key={card.index}');
    expect(deck).toContain('{ index, node: children }');
    expect(deck).toContain('if (done) runOnJS(onGone)(cardIndex);');
    // One turned back to mid-flight comes back onto the deck rather than staying "leaving".
    expect(deck).toContain('card.index !== index && card.index !== next');
    expect(list).toContain('key={`deck-${selectedCategory}`}');
    // The photos either side are loaded before they're turned to.
    expect(list).toContain('Image.prefetch(deckNeighbourPhotos.split');
    expect(list).toContain('cachePolicy={oneCardAtATime ? "memory-disk" : "disk"}');
    // Linen's one card at a time shares the deck's turning and photo loading.
    expect(list).toContain('const oneCardAtATime = serviceDeck || turningPhotos;');
  });

  it('the cards behind fan out either side and close up as the top card is pulled away', () => {
    expect(deck).toMatch(/const NEAR = \{ tilt: -\d+, shift: -\d+, scale: 0\.\d+ \}/);
    expect(deck).toMatch(/const FAR = \{ tilt: \d+, shift: \d+, scale: 0\.\d+ \}/);
    expect(deck).toContain('interpolate(pull.value, [0, 1], [NEAR.tilt, 0])');
  });

  it("the deck's photo stands tall, and a card with several photos shows the first rather than a row to swipe", () => {
    expect(list).toContain('height: Math.round(serviceWideImageWidth * DECK_PHOTO_RATIO)');
    expect(list).toContain('const isMulti = (service.images?.length ?? 0) > 1 && !oneCardAtATime;');
    expect(preview).toContain('deck && styles.deckThumb');
  });

  it("the board keeps Table's columns but not its headings, and its letters stay white whatever the page", () => {
    expect(list).toMatch(/const serviceColumns = serviceTable \|\| serviceBoard\b/);
    expect(list).toMatch(/\{serviceTable && services\.length > 0 \? \(\s*<View style=\{\[styles\.tableHeader/);
    expect(list).toContain('if (serviceBoard) return { ...SV, text: BOARD.letters');
  });

  it('both show in the Branding preview', () => {
    expect(preview).toContain('const deck = pageStyle.serviceLayout === "deck";');
    expect(preview).toContain('const board = pageStyle.serviceLayout === "letterBoard";');
  });
});
