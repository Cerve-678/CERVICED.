import React from 'react';

/**
 * A pop-up that skips its render while it stays hidden.
 *
 * For a component whose whole output sits inside `<Modal visible={visible}>`:
 * hidden before and hidden after, it has nothing on screen to bring up to
 * date, so the parent's redraw (every keystroke, on a big form) can skip it.
 * The moment it opens, `visible` differs and it renders with the latest
 * props.
 *
 * `sameWhileHidden` names what an effect inside it reacts to while hidden,
 * such as the prop a form resets itself from. A hidden render still goes
 * ahead when that changes, so those effects run exactly when they always did.
 * Leave it out only for a pop-up with no such effect.
 *
 * InfoRegScreen's five editors and its page preview use it, so typing in
 * the form doesn't redraw all of them behind it.
 */
export function memoWhileHidden<P extends { visible: boolean }>(
  Component: React.ComponentType<P>,
  sameWhileHidden: (prev: Readonly<P>, next: Readonly<P>) => boolean = () => true,
): React.MemoExoticComponent<React.ComponentType<P>> {
  return React.memo(Component, (prev, next) => !prev.visible && !next.visible && sameWhileHidden(prev, next));
}
