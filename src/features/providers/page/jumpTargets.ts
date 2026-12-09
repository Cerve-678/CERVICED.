import type React from 'react';
import type { ViewInstance } from 'react-native';

import type { PageSectionKey, PageStyle } from '../../../constants/pageStyles';
import { hasProviderPolicyInfo } from '../profilePresentation';
import type { ProviderProfileData } from '../profileTypes';
import type { PageBlockKey } from './sectionOrder';

type SectionRef = React.RefObject<ViewInstance | null>;

export interface PageJumpTarget {
  key: PageSectionKey;
  ref: SectionRef;
}

/** Whether a style links to its sections: Cover's jump bar, Lounge's ruled
 *  links, Planner's diary tabs (owner, 2026-12-01: the tabs need words) and
 *  Bento's and Arc's pills, and Blur's row of links. */
export function wantsSectionLinks(style: PageStyle): boolean {
  return style.jumpBar || style.hero === 'plannerCover' || style.hero === 'bentoTop' || style.hero === 'arcTop' || style.hero === 'blurTop';
}

/**
 * The section links a page style's jump bar shows, only for sections this
 * profile actually has: no Services or Reviews on a link-only page, and
 * Policies lands on the written policies when there are any, else on the
 * policy pictures. Once the provider has put their sections in their own
 * order (page/sectionOrder.ts), the links follow it. Shared by the app's profile and the website so
 * the two offer the same links.
 */
export function pageJumpTargets(
  provider: ProviderProfileData,
  hasJumpBar: boolean,
  policyPageCount: number,
  refs: {
    about: SectionRef;
    services: SectionRef;
    policies: SectionRef;
    policyPages: SectionRef;
    reviews: SectionRef;
  },
  /** The provider's own order, resolved (sectionOrder.ts); null keeps the links as they've always read. */
  order: readonly PageBlockKey[] | null,
): PageJumpTarget[] {
  if (!hasJumpBar) return [];
  const targets: { target: PageJumpTarget; block: PageBlockKey }[] = [
    { target: { key: 'about', ref: refs.about }, block: 'about' },
  ];
  if (!provider.isLinkOnly) targets.push({ target: { key: 'services', ref: refs.services }, block: 'services' });
  if (hasProviderPolicyInfo(provider)) targets.push({ target: { key: 'policies', ref: refs.policies }, block: 'policies' });
  else if (policyPageCount > 0) targets.push({ target: { key: 'policies', ref: refs.policyPages }, block: 'policyPictures' });
  if (!provider.isLinkOnly) targets.push({ target: { key: 'reviews', ref: refs.reviews }, block: 'reviews' });
  if (!order) return targets.map(({ target }) => target);
  const place = (block: PageBlockKey) => {
    const index = order.indexOf(block);
    return index < 0 ? order.length : index;
  };
  // A stable sort: links whose blocks share a place keep the order above.
  return targets
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => place(a.block) - place(b.block) || a.index - b.index)
    .map(({ target }) => target);
}
