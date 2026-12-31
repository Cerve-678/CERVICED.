/**
 * Asks before leaving a Business Details screen with changes that aren't
 * saved: the ✕, the swipe back and Android's back button alike.
 *
 * The screen passes what's being edited (`form`). Once its load finishes
 * (`ready`), that's taken as the saved copy, and leaving is only stopped
 * while the form differs from it. Changing something and changing it back
 * leaves nothing to ask about.
 *
 * usePreventRemove, not a plain beforeRemove listener, because these screens
 * sit in a native stack. The swipe back is also turned off while there are
 * changes, as on ProviderProfileScreen: on iOS the swipe could finish before
 * the question was asked. The ✕ still works and asks first.
 *
 * After a successful save, the screen calls `leaveAfterSave()` instead of
 * navigation.goBack(), so leaving isn't questioned.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePreventRemove, type NavigationAction } from '@react-navigation/native';
import type { DialogButton, DialogPlacement } from '../../components/AppDialog';
import { tr } from '../../i18n';

type ShowConfirm = (
  title: string,
  message: string | undefined,
  buttons: DialogButton[],
  placement?: DialogPlacement,
) => void;

interface LeaveNavigation {
  dispatch: (action: NavigationAction) => void;
  goBack: () => void;
  setOptions: (options: { gestureEnabled: boolean }) => void;
}

interface Options {
  navigation: LeaveNavigation;
  /** Every value the screen saves. Compared as JSON. */
  form: unknown;
  /** True once the screen has finished loading what's saved. */
  ready: boolean;
  showConfirm: ShowConfirm;
}

export function useLeaveWithoutSaving({ navigation, form, ready, showConfirm }: Options) {
  const current = JSON.stringify(form);
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    if (ready && saved === null) setSaved(current);
  }, [ready, saved, current]);

  const hasChanges = saved !== null && current !== saved;
  const leavingAfterSave = useRef(false);

  usePreventRemove(hasChanges, ({ data }) => {
    if (leavingAfterSave.current) {
      navigation.dispatch(data.action);
      return;
    }
    showConfirm(
      tr('providerProfile.businessDetails.leave.title'),
      tr('providerProfile.businessDetails.leave.body'),
      [
        { text: tr('providerProfile.businessDetails.leave.stay'), style: 'cancel' },
        {
          text: tr('providerProfile.businessDetails.leave.leave'),
          style: 'destructive',
          onPress: () => navigation.dispatch(data.action),
        },
      ],
    );
  });

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !hasChanges });
  }, [navigation, hasChanges]);

  const leaveAfterSave = useCallback(() => {
    leavingAfterSave.current = true;
    navigation.goBack();
  }, [navigation]);

  return { hasChanges, leaveAfterSave };
}
