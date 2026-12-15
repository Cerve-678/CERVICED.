import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { DialogButton, DialogPlacement } from '../../components/AppDialog';
import {
  getConversationBlockState,
  reportContent,
  setConversationBlock,
  type ReportKind,
} from '../../services/databaseService';
import { SUPPORT_EMAIL } from '../../constants/support';
import { logger } from '../../utils/logger';
import { toUserMessage } from '../../utils/userFacingError';
import { reportDeviceContext } from './reportContext';
import { tr } from '../../i18n/translate';
import type { FloatingSheetAction } from '../../components/FloatingSheet';
import type { ReportSheetTarget } from './ReportSheet';

interface ChatDialogs {
  showConfirm: (title: string, message: string | undefined, buttons: DialogButton[], placement?: DialogPlacement) => void;
  showAlert: (title: string, message?: string, placement?: DialogPlacement) => void;
}

// A dialog or sheet closes straight after a choice, so a second one opened
// from inside it would be closed with it. Open it after the first has gone.
const NEXT_DIALOG_DELAY_MS = 350;

const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

interface PendingReport extends ReportSheetTarget {
  kind: ReportKind;
  id: string;
}

/**
 * Report and block for a chat between a client and a provider (App Store
 * guideline 1.2). Blocking uses the same block list as Circle; while it's on,
 * the database refuses messages in both directions. Reports go to support
 * through send-support-request, which looks up what was reported itself;
 * the reporter can add a note saying what happened (ReportSheet).
 */
export function useChatSafety({
  conversationId,
  otherName,
  activeMode,
  dialogs,
}: {
  conversationId: string | null;
  otherName: string;
  activeMode: string;
  dialogs: ChatDialogs;
}) {
  const [blockedByMe, setBlockedByMe] = useState(false);
  const { showConfirm, showAlert } = dialogs;

  useEffect(() => {
    if (!conversationId) return;
    let live = true;
    getConversationBlockState(conversationId)
      .then((blocked) => { if (live) setBlockedByMe(blocked); })
      .catch((err) => logger.error('[useChatSafety] block state failed:', err));
    return () => { live = false; };
  }, [conversationId]);

  // The report sheet: who or what is being reported, and whether it's open.
  // The target stays set while the sheet fades out, so its text doesn't
  // vanish mid-fade.
  const [pendingReport, setPendingReport] = useState<PendingReport | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const openReport = useCallback((report: Omit<PendingReport, 'nonce'>) => {
    setPendingReport((prev) => ({ ...report, nonce: (prev?.nonce ?? 0) + 1 }));
    setReportOpen(true);
  }, []);
  const closeReport = useCallback(() => setReportOpen(false), []);

  const sendReport = useCallback(async (kind: ReportKind, id: string, note: string) => {
    // Send while the sheet closes, and show the answer only once it has gone:
    // a dialog opened while another Modal is still leaving can fail to show.
    const sent = reportContent({
      kind,
      id,
      note,
      activeMode,
      ...reportDeviceContext(),
    }).then(
      (result) => ({ ok: true as const, ticketNumber: result.ticketNumber }),
      (err: unknown) => ({ ok: false as const, err }),
    );
    const [outcome] = await Promise.all([sent, wait(NEXT_DIALOG_DELAY_MS)]);
    if (outcome.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showAlert(tr('shared.newc.thanksForTellingUs'), tr('shared.newc2.refRef', { ref: outcome.ticketNumber }));
    } else {
      showAlert(
        tr('shared.reportProblem.failed.title'),
        tr('shared.reportProblem.failed.body', { reason: toUserMessage(outcome.err, 'Please try again in a moment.', 'useChatSafety.sendReport'), email: SUPPORT_EMAIL }),
      );
    }
  }, [activeMode, showAlert]);

  const submitReport = useCallback((note: string) => {
    if (!pendingReport) return;
    setReportOpen(false);
    void sendReport(pendingReport.kind, pendingReport.id, note);
  }, [pendingReport, sendReport]);

  /** Render with `<ReportSheet {...reportSheet} />`. */
  const reportSheet = useMemo(() => ({
    target: pendingReport,
    visible: reportOpen,
    onCancel: closeReport,
    onSend: submitReport,
  }), [closeReport, pendingReport, reportOpen, submitReport]);

  const setBlocked = useCallback(async (blocked: boolean) => {
    if (!conversationId) return;
    try {
      await setConversationBlock(conversationId, blocked);
      setBlockedByMe(blocked);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      showAlert(
        blocked ? tr('shared.newc2.blockFailed', { name: otherName }) : tr('shared.newc2.unblockFailed', { name: otherName }),
        toUserMessage(err, 'Please try again in a moment.', 'useChatSafety.setBlocked'),
      );
    }
  }, [conversationId, otherName, showAlert]);

  const confirmBlock = useCallback(() => {
    showConfirm(
      tr('shared.newc2.blockQ', { name: otherName }),
      tr('shared.newc.neitherOfYouWillBeAble'),
      [
        { text: tr('common.cancel'), style: 'cancel' },
        { text: tr('shared.newc.block'), style: 'destructive', onPress: () => { void setBlocked(true); } },
      ],
    );
  }, [otherName, setBlocked, showConfirm]);

  const confirmReportPerson = useCallback(() => {
    if (!conversationId) return;
    openReport({
      kind: 'conversation',
      id: conversationId,
      title: tr('shared.newc2.reportQ', { name: otherName }),
      message: tr('shared.chatReport.personBody'),
    });
  }, [conversationId, openReport, otherName]);

  /** The header "⋯" menu: report the other person, and block or unblock
   *  them. It's the client booking detail's floating ⋯ sheet; render it with
   *  `<FloatingActionSheet {...chatMenu} />`. */
  const [menuOpen, setMenuOpen] = useState(false);
  const openChatMenu = useCallback(() => {
    if (!conversationId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMenuOpen(true);
  }, [conversationId]);
  const closeChatMenu = useCallback(() => setMenuOpen(false), []);

  const chatMenu = useMemo(() => {
    // The sheet closes first; a confirm opened straight away would be a second
    // Modal presenting while the first is still leaving.
    const thenOpen = (fn: () => void) => () => { setMenuOpen(false); setTimeout(fn, NEXT_DIALOG_DELAY_MS); };
    const actions: FloatingSheetAction[] = [
      { key: 'report', icon: 'flag-outline', title: tr('shared.newc2.reportName', { name: otherName }), onPress: thenOpen(confirmReportPerson) },
      blockedByMe
        ? { key: 'unblock', icon: 'lock-open-outline', title: tr('shared.newc2.unblockName', { name: otherName }), onPress: () => { setMenuOpen(false); void setBlocked(false); } }
        : { key: 'block', icon: 'ban-outline', title: tr('shared.newc2.blockName', { name: otherName }), onPress: thenOpen(confirmBlock) },
    ];
    return { visible: menuOpen, onClose: closeChatMenu, actions };
  }, [blockedByMe, closeChatMenu, confirmBlock, confirmReportPerson, menuOpen, otherName, setBlocked]);

  /** Press and hold on a message from the other person. */
  const confirmReportMessage = useCallback((messageId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    openReport({
      kind: 'message',
      id: messageId,
      title: tr('shared.newc.reportThisMessage'),
      message: tr('shared.chatReport.messageBody'),
    });
  }, [openReport]);

  const unblock = useCallback(() => { void setBlocked(false); }, [setBlocked]);

  return { blockedByMe, openChatMenu, chatMenu, confirmReportMessage, reportSheet, unblock };
}
