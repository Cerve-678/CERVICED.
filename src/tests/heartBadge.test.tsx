// The small heart on a hearted chat message (20261216120000_chat_message_heart).
import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({ isDarkMode: false, palette: new Proxy({}, { get: () => '#3F1E36' }), theme: {} }),
}));
jest.mock('../i18n', () => ({ tr: (key: string) => key, useTranslation: () => undefined }));

import { HeartBadge } from '../features/messaging/HeartBadge';

it('says it is hearted to a screen reader', () => {
  const { getByLabelText } = render(<HeartBadge mine={false} />);
  expect(getByLabelText('shared.chat.heart.label')).toBeTruthy();
});

it('sits on the corner facing the middle: right of their bubble, left of mine', () => {
  const theirs = StyleSheet.flatten(render(<HeartBadge mine={false} />).getByLabelText('shared.chat.heart.label').props['style']);
  const mine = StyleSheet.flatten(render(<HeartBadge mine />).getByLabelText('shared.chat.heart.label').props['style']);
  expect(theirs.right).toBeDefined();
  expect(theirs.left).toBeUndefined();
  expect(mine.left).toBeDefined();
  expect(mine.right).toBeUndefined();
});

import { ChatCardBubble } from '../features/messaging/ChatContextViews';

it('offers the screen reader\'s Heart action on the card itself, which is what VoiceOver focuses', () => {
  const onHeart = jest.fn();
  const tree = render(
    <ChatCardBubble kind="service" fallbackText="Service: Box braids" details={undefined}
      mine={false} side="client" otherName="Ama" onHeart={onHeart} onTap={jest.fn()} onLongPress={jest.fn()} />,
  ).toJSON() as { props: { accessibilityActions?: { name: string }[]; onAccessibilityAction?: (e: unknown) => void } };
  expect(tree.props.accessibilityActions?.map((a) => a.name)).toEqual(['heart']);
  tree.props.onAccessibilityAction?.({ nativeEvent: { actionName: 'heart' } });
  expect(onHeart).toHaveBeenCalledTimes(1);
});
