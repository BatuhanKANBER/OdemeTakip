import { DomainError } from '../../domain/errors';
import { PaymentNotFoundError } from '../../domain/repositories/IPaymentRepository';

/** Hataları kullanıcıya gösterilecek kısa Türkçe mesaja çevirir. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof PaymentNotFoundError) return 'Bu ödeme artık yok.';
  if (error instanceof DomainError) return error.message;
  return 'Bir sorun oluştu. Tekrar dene.';
}
