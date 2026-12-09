// src/features/providers/page/pageTabs.ts
//
// Branding → Layout's Work and Services tabs (owner, 2026-12-09: "the grid is
// portfolio, contact, reviews and then the other tab is services", on a
// CERVICED top rather than a social one). Under the style's own top, the page
// keeps its About, shows the provider's notes (policies, policy pictures,
// additional information, their own sections) as a row of cards that open in
// place, then two tabs: Work, with their photos, reviews and hours and
// contact, and Services, the price list. Every block keeps its style's look
// and the provider's order (sectionOrder.ts) inside its part of the page.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import type { ViewInstance } from 'react-native';

import type { PageStyle } from '../../../constants/pageStyles';
import type { PageBlockKey } from './sectionOrder';

export type PageTab = 'work' | 'services';

/** The blocks each part of a tabbed page holds. About, and anything not
 *  named here, stays above the tabs. */
const WORK_BLOCKS: ReadonlySet<PageBlockKey> = new Set<PageBlockKey>(['photos', 'reviews', 'hoursContact']);
const SERVICES_BLOCKS: ReadonlySet<PageBlockKey> = new Set<PageBlockKey>(['services']);
const NOTE_BLOCKS: ReadonlySet<PageBlockKey> = new Set<PageBlockKey>(['policies', 'policyPictures', 'additionalInfo', 'ownSections']);

/** Whether this page is drawn with the tabs: the switch is on, and there's a
 *  price list to put under Services (a link-only page has none, so it stays
 *  in one). */
export function usesPageTabs(style: PageStyle, isLinkOnly: boolean): boolean {
  return !!style.pageTabs && !isLinkOnly;
}

export interface TabbedOrder {
  /** Above the cards: About, and anything newer that no part names. */
  top: PageBlockKey[];
  /** The cards' sections, in the provider's order. */
  notes: PageBlockKey[];
  work: PageBlockKey[];
  services: PageBlockKey[];
}

/**
 * The page's order (resolveBlockOrder), split into the parts of a tabbed
 * page. With no order of their own saved, Work opens on their photos (the
 * owner's "the grid is portfolio, contact, reviews"); a saved order is kept
 * as they dragged it.
 */
export function splitTabbedOrder(order: readonly PageBlockKey[], ownOrderSaved: boolean): TabbedOrder {
  const split: TabbedOrder = { top: [], notes: [], work: [], services: [] };
  for (const key of order) {
    if (WORK_BLOCKS.has(key)) split.work.push(key);
    else if (SERVICES_BLOCKS.has(key)) split.services.push(key);
    else if (NOTE_BLOCKS.has(key)) split.notes.push(key);
    else split.top.push(key);
  }
  if (!ownOrderSaved && split.work.includes('photos')) {
    split.work = ['photos', ...split.work.filter(key => key !== 'photos')];
  }
  return split;
}

/** Which tab is showing and which card is open. */
export interface PageTabsControl {
  tab: PageTab;
  /** The open card's key (PageNote.key), or null. */
  note: string | null;
  setTab: (tab: PageTab) => void;
  /** Opens a card, or closes it when it's the open one. */
  toggleNote: (key: string) => void;
}

/** A tabbed page's state, kept on its own (the Branding preview). */
export function usePageTabsState(): PageTabsControl {
  const [tab, setTab] = useState<PageTab>('work');
  const [note, setNote] = useState<string | null>(null);
  const toggleNote = useCallback((key: string) => setNote(open => (open === key ? null : key)), []);
  return useMemo(() => ({ tab, note, setTab, toggleNote }), [tab, note, toggleNote]);
}

/** The card keys of the two notes a section link can land on. */
export const POLICIES_NOTE = 'policies';
export const POLICY_PICTURES_NOTE = 'policyPictures';

type SectionRef = React.RefObject<ViewInstance | null>;

/**
 * A tabbed page's state on a page that scrolls to its sections (the app's
 * profile, the website). Every part stays drawn, the ones not showing
 * hidden, so each section link and Book button still has its section to
 * land on: `reveal` shows the tab or opens the card the section is in first,
 * and says whether it had to, so the scroll can wait for it to be drawn.
 */
export function usePageTabs(
  enabled: boolean,
  refs: { services: SectionRef; reviews: SectionRef; policies: SectionRef; policyPages: SectionRef },
): PageTabsControl & { reveal: (target: ViewInstance | null) => boolean } {
  const control = usePageTabsState();
  // The latest state, so reveal can tell whether anything changes without
  // being remade on every tap.
  const current = useRef(control);
  useEffect(() => {
    current.current = control;
  }, [control]);
  const { services, reviews, policies, policyPages } = refs;
  const reveal = useCallback((target: ViewInstance | null): boolean => {
    if (!enabled || !target) return false;
    const { tab, note, setTab, toggleNote } = current.current;
    if (target === services.current) {
      if (tab === 'services') return false;
      setTab('services');
      return true;
    }
    if (target === reviews.current) {
      if (tab === 'work') return false;
      setTab('work');
      return true;
    }
    const noteKey = target === policies.current ? POLICIES_NOTE : target === policyPages.current ? POLICY_PICTURES_NOTE : null;
    if (noteKey && note !== noteKey) {
      toggleNote(noteKey);
      return true;
    }
    return false;
  }, [enabled, services, reviews, policies, policyPages]);
  return useMemo(() => ({ ...control, reveal }), [control, reveal]);
}
