import type { Payment, PaymentChanges, PaymentInput } from '../entities/Payment';

export interface IPaymentRepository {
  getAll(): Promise<ReadonlyArray<Payment>>;
  getById(id: string): Promise<Payment | null>;
  /** @throws PaymentValidationError | PaymentPersistenceError */
  create(input: PaymentInput): Promise<Payment>;
  /** @throws PaymentNotFoundError | PaymentValidationError | PaymentPersistenceError */
  update(id: string, changes: PaymentChanges): Promise<Payment>;
  /** Silinen kayıtları aynı kimlikle geri yükler (geri al). @throws PaymentValidationError | PaymentPersistenceError */
  restore(payments: ReadonlyArray<Payment>): Promise<ReadonlyArray<Payment>>;
  /** İdempotent: kayıt yoksa sessizce tamamlanır. @throws PaymentPersistenceError */
  delete(id: string): Promise<void>;
  /** İdempotent toplu silme. @throws PaymentPersistenceError */
  deleteMany(ids: ReadonlyArray<string>): Promise<void>;
  /** Tüm ödemeleri ve yedeklerini depolamadan kaldırır. @throws PaymentPersistenceError */
  clear(): Promise<void>;
}

export class PaymentNotFoundError extends Error {
  readonly paymentId: string;

  constructor(paymentId: string) {
    super(`Ödeme bulunamadı: ${paymentId}`);
    this.name = 'PaymentNotFoundError';
    this.paymentId = paymentId;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class PaymentPersistenceError extends Error {
  readonly originalError: unknown;

  constructor(message: string, originalError: unknown) {
    super(message);
    this.name = 'PaymentPersistenceError';
    this.originalError = originalError;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
