// Message text in both chats is 15pt, a step up from 14 (owner, 2026-12-16:
// "make text size a bit bigger … in app messaging").
import fs from 'fs';
import path from 'path';

const screens = [
  'src/screens/client/ProviderChatScreen.tsx',
  'src/screens/provider/ProviderConversationScreen.tsx',
];

it.each(screens)('%s draws message text at 15pt with a 21pt line', (file) => {
  const source = fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
  const block = source.match(/bubbleText: \{[^}]*\}/)?.[0] ?? '';
  expect(block).toMatch(/fontSize: 15\b/);
  expect(block).toMatch(/lineHeight: 21\b/);
});
