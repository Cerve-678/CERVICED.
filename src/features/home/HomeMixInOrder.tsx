import React, { useState } from 'react';
import { View } from 'react-native';
import { keepMixOrder, orderHomeMix } from './homeMix';

interface HomeMixInOrderProps {
  /** The mix's sections that have something to show, by key (homeMix.ts). */
  sections: Record<string, React.ReactNode>;
  maleRelevant: boolean;
  /** This visit's seed (useNewOrderEachVisit): a new one reshuffles. */
  seed: number;
}

interface ShownOrder {
  seed: number;
  rules: string;
  keys: string;
  order: string[];
}

/**
 * Draws Home's mix in this visit's order. Sections arrive one by one as their
 * data lands, and one arriving mustn't reshuffle the ones already on screen,
 * so the order shown last is kept and only the new section is fitted in
 * (keepMixOrder). A new seed or a change in the rules starts a fresh order.
 *
 * The last order lives in state and is updated while drawing, React's own
 * pattern for "remember what the last render showed". It used to sit in a
 * ref read and written during HomeScreen's render, which is why the React
 * Compiler skipped the whole of Home.
 */
export function HomeMixInOrder({ sections, maleRelevant, seed }: HomeMixInOrderProps) {
  const keys = Object.keys(sections);
  const rules = `${maleRelevant}`;
  const keysSignature = keys.join('|');
  const [shown, setShown] = useState<ShownOrder | null>(null);

  let order: string[];
  if (shown && shown.seed === seed && shown.rules === rules && shown.keys === keysSignature) {
    order = shown.order;
  } else {
    const fresh = orderHomeMix({ keys, maleRelevant, seed });
    order = shown && shown.seed === seed && shown.rules === rules ? keepMixOrder(shown.order, fresh) : fresh;
    setShown({ seed, rules, keys: keysSignature, order });
  }

  return (
    <>
      {order.map(key => (
        <View key={key}>
          {sections[key]}
        </View>
      ))}
    </>
  );
}
