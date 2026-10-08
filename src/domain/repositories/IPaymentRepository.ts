import type { PaidMonthChange, Payment, PaymentChanges, PaymentInput } from '../entities/Payment';
import { DomainError } from '../errors';

export interface IPaymentRepository {
  getAll(): Promise<ReadonlyArray<Payment>>;
  getById(id: string): Promise<Payment | null>;
  /** `paid` verilirse o ayın ödendi bilgisi de aynı yazmada kaydedilir. @throws PaymentValidationError | PersistenceError */
  create(input: PaymentInput, paid?: PaidMonthChange): Promise<Payment>;
  /** @throws PaymentNotFoundError | PaymentValidationError | PersistenceError */
  update(id: string, changes: PaymentChanges, paid?: PaidMonthChange): Promise<Payment>;
  /** Tek bir ayın ödendi bilgisini değiştirir. @throws PaymentNotFoundError | PersistenceError */
  setPaidMonth(id: string, change: PaidMonthChange): Promise<Payment>;
  /** Silinen kayıtları aynı kimlikle geri yükler (geri al). @throws PaymentValidationError | PersistenceError */
  restore(payments: ReadonlyArray<Payment>): Promise<ReadonlyArray<Payment>>;
  /** İdempotent: kayıt yoksa sessizce tamamlanır. @throws PersistenceError */
  delete(id: string): Promise<void>;
  /** İdempotent toplu silme. @throws PersistenceError */
  deleteMany(ids: ReadonlyArray<string>): Promise<void>;
  /** Tüm ödemeleri ve yedeklerini depolamadan kaldırır. @throws PersistenceError */
  clear(): Promise<void>;
}

export class PaymentNotFoundError extends DomainError {
  readonly paymentId: string;

  constructor(paymentId: string) {
    super(`Ödeme bulunamadı: ${paymentId}`);
    this.paymentId = paymentId;
  }
}
