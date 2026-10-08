import { useCallback } from 'react';

import { usePaymentActions } from '../context/PaymentContext';
import { useReminders } from '../context/ReminderContext';
import { useSalary } from '../context/SalaryContext';
import { useTheme } from '../theme/ThemeContext';

/**
 * Tüm ödemeleri, maaş bilgisini ve görünüm ayarlarını siler; ekranı ilk açılış durumuna döndürür.
 * Adımlardan biri başarısız olsa da diğerleri tamamlanır, ilk hata yeniden fırlatılır.
 */
export function useAppReset(): () => Promise<void> {
  const { clearPayments, resetView } = usePaymentActions();
  const { clearSalary } = useSalary();
  const { resetAppearance } = useTheme();
  const { reset: resetReminders } = useReminders();

  return useCallback(async () => {
    const results = await Promise.allSettled([clearPayments(), clearSalary(), resetAppearance(), resetReminders()]);
    resetView();
    const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    if (failure !== undefined) {
      const reason: unknown = failure.reason;
      throw reason;
    }
  }, [clearPayments, clearSalary, resetAppearance, resetReminders, resetView]);
}
