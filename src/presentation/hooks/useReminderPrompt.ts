import { useCallback } from 'react';

import { useDialog } from '../context/DialogContext';
import { useReminders } from '../context/ReminderContext';

/** İlk ödeme eklendiğinde bildirim iznini bir kez, gerekçesiyle birlikte sorar. */
export function useReminderPrompt(): () => Promise<void> {
  const { settings, permission, setEnabled, markPermissionPrompted } = useReminders();
  const { confirm } = useDialog();

  return useCallback(async () => {
    // Android 13+ hiç sorulmamış izni de `denied` bildirir; belirleyici olan tekrar sorulabilmesi.
    const canAsk = permission.status !== 'granted' && permission.canAskAgain;
    if (!settings.enabled || settings.permissionPrompted || !canAsk) return;
    markPermissionPrompted();
    const accepted = await confirm({
      title: 'Hatırlatayım mı?',
      message: 'Son ödeme gününden bir gün önce bildirim gönderirim.',
      confirmLabel: 'Hatırlat',
      cancelLabel: 'Şimdi değil',
    });
    await setEnabled(accepted);
  }, [settings.enabled, settings.permissionPrompted, permission, markPermissionPrompted, confirm, setEnabled]);
}
