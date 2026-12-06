import React from 'react';

/**
 * Holds a page of a pager as it last drew while it's far from the one on
 * screen, instead of redrawing it on every change to the screen around it.
 *
 * `frozen` both before and after: the page is out of sight (InfoRegScreen
 * passes "more than one page away", so the neighbour a swipe reveals stays
 * live), and it skips. The moment it comes within reach, `frozen` changes and
 * it draws with the latest everything. Components inside it still update
 * from their own state and from context; only redraws handed down from the
 * parent wait.
 *
 * A page that becomes the destination of a jump must stop being frozen
 * before the jump's slide starts, or it slides in showing how it last looked.
 * InfoRegScreen's goToSection sets the active page first for that reason.
 */
export const FreezeWhenFar = React.memo(
  function FreezeWhenFar({ children }: { frozen: boolean; children: React.ReactNode }) {
    return <>{children}</>;
  },
  (prev, next) => prev.frozen && next.frozen,
);
