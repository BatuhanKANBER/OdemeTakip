import { useCallback } from 'react';

import type { Payment } from '../../domain/entities/Payment';
import { useDialog } from '../context/DialogContext';
import { usePaymentActions } from '../context/PaymentContext';
import { useSnackbar } from '../context/SnackbarContext';

export interface PaymentRemovalRequest {
  readonly payments: ReadonlyArray<Payment>;
  readonly title: string;
  readonly message: string;
  readonly successText: string;
  readonly confirmLabel?: string;
  /** Onaydan hemen sonra (ör. açık formu kapatmak için). */
  readonly onConfirmed?: () => void;
}

/** Onay ister, siler ve bildirimde "Geri Al" sunar. Silindiyse `true` döner. */
export function usePaymentRemoval(): (request: PaymentRemovalRequest) => Promise<boolean> {
  const { confirm, showError } = useDialog();
  const { show } = useSnackbar();
  const { deletePayments, restorePayments } = usePaymentActions();

  return useCallback(
    async ({ payments, title, message, successText, confirmLabel = 'Sil', onConfirmed }: PaymentRemovalRequest) => {
      if (payments.length === 0) return false;
      const confirmed = await confirm({ title, message, tone: 'danger', confirmLabel });
      if (!confirmed) return false;

      onConfirmed?.();
      try {
        await deletePayments(payments.map((payment) => payment.id));
      } catch (error) {
        await showError('Silinemedi', error);
        return false;
      }

      show(successText, {
        label: 'Geri Al',
        onPress: () => {
          restorePayments(payments).catch((error: unknown) => showError('Geri alınamadı', error));
        },
      });
      return true;
    },
    [confirm, showError, show, deletePayments, restorePayments],
  );
}
