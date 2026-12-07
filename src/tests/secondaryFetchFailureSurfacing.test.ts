import fs from 'fs';
import path from 'path';
import { readDatabaseLayer } from './databaseLayerSource';

const read = (...parts: string[]): string =>
  fs.readFileSync(path.join(__dirname, '..', ...parts), 'utf8');

/**
 * The bug class these guard against: a secondary fetch or write fails, the
 * failure is swallowed, and the UI carries on rendering a state the server
 * never agreed to — an empty conversation list that means "we couldn't
 * check", toggle defaults presented as the user's own saved preferences, or a
 * notification shown as read/deleted when the write was rejected.
 *
 * Each screen must be able to say "that didn't work" rather than falling
 * through to happy-path copy.
 */
describe('secondary fetch and write failures are surfaced, not swallowed', () => {
  const database = readDatabaseLayer();

  describe('conversation lists', () => {
    it('gives the client message list a real error state with a retry', () => {
      const source = read('screens', 'client', 'MessagesScreen.tsx');

      // The empty catch that made a failed fetch look like an empty inbox.
      expect(source).not.toContain('catch { /* offline — keep whatever we have */ }');
      expect(source).toContain('const [loadError, setLoadError] = useState<string | null>(null)');
      expect(source).toContain('toUserMessage(');
      // A failure must not be able to render the "No messages yet" copy.
      expect(source).toContain('loadError ? (');
      expect(source).toContain("tr('clientAccount.messages.loadFailed')");
    });

    it('gives the provider inbox the same treatment, not just the client half', () => {
      const source = read('screens', 'provider', 'ProviderInboxScreen.tsx');

      expect(source).not.toContain("logger.error('[ProviderInbox] load conversations failed:', err)");
      expect(source).toContain('const [loadError,     setLoadError]     = useState<string | null>(null)');
      // Classification failures must surface rather than misfiling clients.
      expect(source).toContain('setLoadError(toUserMessage(error,');
      expect(source).toContain("tr('providerBusiness.inbox.loadFailedTitle')");
    });
  });

  describe('notification preferences', () => {
    it('makes the service report a failed read instead of returning defaults', () => {
      const start = database.indexOf('async function readStoredNotificationPreferences');
      // The next function after the preference read/write helpers. Anchored on
      // a function name, and both ends checked, so a renamed or deleted
      // neighbour fails here instead of silently widening the slice to the end
      // of the database layer.
      const end = database.indexOf('export async function getMyServiceBookingRows', start);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(end).toBeGreaterThan(start);
      const section = database.slice(start, end);

      // Returning DEFAULT_NOTIF_PREFS on error made "we could not read your
      // settings" indistinguishable from "these are your settings" — and the
      // push edge function gates on the real stored value.
      expect(section).not.toContain('if (error) return DEFAULT_NOTIF_PREFS;');
      expect(section).toContain('if (error) throw error;');
      // A write with no session must not resolve as a success.
      expect(section).not.toContain('if (!user) return;');
      expect(section).toContain('throw new Error("Not signed in")');
    });

    it('never renders default toggles as saved preferences after a failed load', () => {
      const source = read('features', 'notifications', 'NotificationPreferencesView.tsx');

      // Scoped to the preference calls — the bare `.catch(() => {})` on the
      // Haptics calls is a legitimate fire-and-forget, not a swallowed write.
      expect(source).not.toMatch(
        /(loadPrefs|save)\([^)]*\)[\s\S]{0,200}?\.catch\(\(\) => \{\}\)/,
      );
      expect(source).toContain("useState<'loading' | 'ready' | 'error'>('loading')");
      // The toggle rows are gated behind a successful load.
      expect(source).toContain("{loadState === 'ready' && (");
      expect(source).toContain("{loadState === 'error' && (");
    });

    it('never shows the saved footer when the write failed', () => {
      const source = read('features', 'notifications', 'NotificationPreferencesView.tsx');

      // "Preferences saved automatically." must sit in the else branch of the
      // save-error check, so a failed write can't display it.
      const footer = source.slice(
        source.indexOf('{saveError ? ('),
        source.indexOf('</>', source.indexOf('{saveError ? (')),
      );
      expect(footer).toContain("tr('shared.newc.yourLastChangeHasnTBeen')");
      expect(footer).toContain('onPress={retrySave}');
      expect(footer.indexOf("tr('shared.newc.preferencesSavedAutomatically')")).toBeGreaterThan(
        footer.indexOf(') : ('),
      );
      // The flush-on-unmount save still has no UI to report to, but must log.
      expect(source).toContain('save(pendingPrefs.current)');
      expect(source).toContain('flush-on-unmount save failed');
    });
  });

  describe('optimistic notification actions', () => {
    const source = read('screens', 'shared', 'NotificationsScreen.tsx');

    it('rolls back a failed mark-read and delete instead of swallowing', () => {
      // These fire-and-forget catches made the outer try/catch unreachable, so
      // the logger.error below them could never run.
      expect(source).not.toContain('markNotificationRead(notificationId).catch(() => {})');
      expect(source).not.toContain('markAllNotificationsRead().catch(() => {})');
      expect(source).not.toContain('dbDeleteNotification(notificationId).catch(() => {})');

      expect(source).toContain('await markNotificationRead(notificationId)');
      expect(source).toContain('await markAllNotificationsRead(');
      expect(source).toContain('await dbDeleteNotification(notificationId)');

      // Rollback: read flag restored, deleted row re-inserted at its position.
      expect(source).toContain('{ ...n, read: false }');
      expect(source).toContain('next.splice(Math.min(index, next.length), 0, removed)');
      expect(source).toContain('const [actionError, setActionError] = useState<string | null>(null)');
    });

    it('deletes through the RPC, since notifications has no DELETE policy', () => {
      const start = database.indexOf('export async function deleteNotification');
      // Just this function: up to its closing brace.
      const section = database.slice(start, database.indexOf('\n}\n', start) + 2);

      // A raw .delete() would match zero rows and resolve successfully, so the
      // screen's rollback would never fire.
      expect(section).toContain('supabase.rpc("delete_own_notification"');
      expect(section).not.toContain('.delete()');
      expect(section).toContain('if (error) throw error;');
    });
  });
});
