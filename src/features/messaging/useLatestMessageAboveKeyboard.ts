/**
 * Keeps a chat's newest message in view when the keyboard opens.
 *
 * Opening the keyboard shortens the message list (KeyboardDismissView pads it
 * up by the keyboard's height), but a list doesn't follow its own end when it
 * gets shorter: the scroll position stays where it was, so the last messages
 * ended up behind the keyboard and the message box. Its onLayout scroll fires
 * while the keyboard is still animating in, before the list has its final
 * height. keyboardDidShow comes once the keyboard is fully up, on both
 * platforms, so scrolling to the end then lands on the real last message.
 */
import { useEffect, type RefObject } from 'react';
import { Keyboard } from 'react-native';

interface ScrollsToEnd {
  scrollToEnd: (params?: { animated?: boolean }) => void;
}

export function useLatestMessageAboveKeyboard(listRef: RefObject<ScrollsToEnd | null>): void {
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      listRef.current?.scrollToEnd({ animated: true });
    });
    return () => sub.remove();
  }, [listRef]);
}
