import { PaymentValidationError } from '../../domain/entities/Payment';
import { SalaryValidationError } from '../../domain/entities/Salary';
import { PaymentNotFoundError, PaymentPersistenceError } from '../../domain/repositories/IPaymentRepository';
import { SalaryPersistenceError } from '../../domain/repositories/ISalaryRepository';

/** Domain/data hatalarını kullanıcıya gösterilecek Türkçe mesaja çevirir. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof PaymentValidationError || error instanceof SalaryValidationError) return error.message;
  if (error instanceof PaymentPersistenceError || error instanceof SalaryPersistenceError) return error.message;
  if (error instanceof PaymentNotFoundError) return 'Ödeme bulunamadı. Liste güncellendi.';
  return 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.';
}
