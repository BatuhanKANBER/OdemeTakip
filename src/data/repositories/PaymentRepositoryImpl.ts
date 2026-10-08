import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  PaymentValidationError,
  applyPaymentChanges,
  createPayment,
  hasValidationErrors,
  isPaymentCategory,
  isPaymentStatus,
  isValidIsoDate,
  validatePaymentInput,
  type IsoDate,
  type IsoDateTime,
  type MinorUnits,
  type Payment,
  type PaymentCategory,
  type PaymentChanges,
  type PaymentInput,
  type PaymentStatus,
} from '../../domain/entities/Payment';
import {
  PaymentNotFoundError,
  PaymentPersistenceError,
  type IPaymentRepository,
} from '../../domain/repositories/IPaymentRepository';
import type { EnumerableKeyValueStorage } from '../storage/KeyValueStorage';

export interface PaymentRepositoryOptions {
  readonly storage?: EnumerableKeyValueStorage;
  readonly storageKey?: string;
  readonly generateId?: () => string;
  readonly now?: () => Date;
}

interface PaymentRecordV1 {
  readonly id: string;
  readonly name: string;
  readonly amount: MinorUnits;
  readonly dueDate: IsoDate;
  readonly category: PaymentCategory;
  readonly status: PaymentStatus;
  readonly paidAt: IsoDateTime | null;
  readonly createdAt: IsoDateTime;
  readonly updatedAt: IsoDateTime;
}

interface PaymentStoreV1 {
  readonly version: typeof STORE_VERSION;
  readonly payments: ReadonlyArray<PaymentRecordV1>;
}

interface DeserializeResult {
  readonly payments: ReadonlyArray<Payment>;
  readonly isIntact: boolean;
}

interface Mutation<T> {
  readonly next: ReadonlyArray<Payment>;
  readonly result: T;
}

const STORE_VERSION = 1;
const DEFAULT_STORAGE_KEY = '@odemetakip/payments';
const BACKUP_KEY_SEGMENT = ':backup:';
const MAX_ID_ATTEMPTS = 5;

const noop = (): void => undefined;

const defaultGenerateId = (): string =>
  `pay_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is ReadonlyArray<unknown> {
  return Array.isArray(value);
}

function isIsoDateTime(value: unknown): value is IsoDateTime {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isPaymentRecord(value: unknown): value is PaymentRecordV1 {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    typeof value.amount === 'number' &&
    Number.isSafeInteger(value.amount) &&
    isValidIsoDate(value.dueDate) &&
    isPaymentCategory(value.category) &&
    isPaymentStatus(value.status) &&
    (value.paidAt === null || isIsoDateTime(value.paidAt)) &&
    isIsoDateTime(value.createdAt) &&
    isIsoDateTime(value.updatedAt)
  );
}

const toEntity = (record: PaymentRecordV1): Payment => ({
  id: record.id,
  name: record.name,
  amount: record.amount,
  dueDate: record.dueDate,
  category: record.category,
  status: record.status,
  paidAt: record.paidAt,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

const toRecord = (payment: Payment): PaymentRecordV1 => ({
  id: payment.id,
  name: payment.name,
  amount: payment.amount,
  dueDate: payment.dueDate,
  category: payment.category,
  status: payment.status,
  paidAt: payment.paidAt,
  createdAt: payment.createdAt,
  updatedAt: payment.updatedAt,
});

export class PaymentRepositoryImpl implements IPaymentRepository {
  private readonly storage: EnumerableKeyValueStorage;
  private readonly storageKey: string;
  private readonly generateId: () => string;
  private readonly now: () => Date;

  private cache: ReadonlyArray<Payment> | null = null;
  private pendingLoad: Promise<ReadonlyArray<Payment>> | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(options: PaymentRepositoryOptions = {}) {
    this.storage = options.storage ?? AsyncStorage;
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.generateId = options.generateId ?? defaultGenerateId;
    this.now = options.now ?? (() => new Date());
  }

  getAll(): Promise<ReadonlyArray<Payment>> {
    return this.load();
  }

  async getById(id: string): Promise<Payment | null> {
    const payments = await this.load();
    return payments.find((payment) => payment.id === id) ?? null;
  }

  create(input: PaymentInput): Promise<Payment> {
    return this.mutate((payments) => {
      const payment = createPayment(input, { id: this.nextUniqueId(payments), now: this.now() });
      return { next: [...payments, payment], result: payment };
    });
  }

  update(id: string, changes: PaymentChanges): Promise<Payment> {
    return this.mutate((payments) => {
      const current = payments.find((payment) => payment.id === id);
      if (current === undefined) throw new PaymentNotFoundError(id);
      const updated = applyPaymentChanges(current, changes, this.now());
      return {
        next: payments.map((payment) => (payment.id === id ? updated : payment)),
        result: updated,
      };
    });
  }

  restore(payments: ReadonlyArray<Payment>): Promise<ReadonlyArray<Payment>> {
    return this.mutate((current) => {
      const restored = payments.map((payment) => {
        const errors = validatePaymentInput(payment);
        if (hasValidationErrors(errors)) throw new PaymentValidationError(errors);
        return toEntity(toRecord(payment));
      });
      if (restored.length === 0) return { next: current, result: restored };

      const restoredIds = new Set(restored.map((payment) => payment.id));
      const kept = current.filter((payment) => !restoredIds.has(payment.id));
      return { next: [...kept, ...restored], result: restored };
    });
  }

  delete(id: string): Promise<void> {
    return this.deleteMany([id]);
  }

  deleteMany(ids: ReadonlyArray<string>): Promise<void> {
    const targets = new Set(ids);
    return this.mutate((payments) => {
      const next = payments.filter((payment) => !targets.has(payment.id));
      return { next: next.length === payments.length ? payments : next, result: undefined };
    });
  }

  clear(): Promise<void> {
    return this.enqueue(async () => {
      try {
        const keys = await this.storage.getAllKeys();
        const backupPrefix = `${this.storageKey}${BACKUP_KEY_SEGMENT}`;
        const owned = keys.filter((key) => key === this.storageKey || key.startsWith(backupPrefix));
        if (owned.length > 0) await this.storage.multiRemove(owned);
      } catch (error) {
        throw new PaymentPersistenceError('Ödemeler silinemedi. Lütfen tekrar deneyin.', error);
      }
      this.cache = [];
    });
  }

  private load(): Promise<ReadonlyArray<Payment>> {
    if (this.cache !== null) return Promise.resolve(this.cache);
    if (this.pendingLoad === null) {
      this.pendingLoad = this.readFromStorage()
        .then((payments) => {
          this.cache = payments;
          return payments;
        })
        .finally(() => {
          this.pendingLoad = null;
        });
    }
    return this.pendingLoad;
  }

  private mutate<T>(transform: (current: ReadonlyArray<Payment>) => Mutation<T>): Promise<T> {
    const task = async (): Promise<T> => {
      const current = await this.load();
      const { next, result } = transform(current);
      if (next !== current) {
        await this.persist(next);
        this.cache = next;
      }
      return result;
    };

    return this.enqueue(task);
  }

  /** Yazma işlemlerini sıraya alır; eşzamanlı çağrılar birbirini ezmez. */
  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(task);
    this.writeQueue = run.then(noop, noop);
    return run;
  }

  private async readFromStorage(): Promise<ReadonlyArray<Payment>> {
    let raw: string | null;
    try {
      raw = await this.storage.getItem(this.storageKey);
    } catch (error) {
      throw new PaymentPersistenceError('Ödemeler okunamadı.', error);
    }

    if (raw === null) return [];

    const { payments, isIntact } = this.deserialize(raw);
    if (!isIntact) await this.recoverFromCorruption(raw, payments);
    return payments;
  }

  private deserialize(raw: string): DeserializeResult {
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return { payments: [], isIntact: false };
    }

    const items = isRecord(data) && data.version === STORE_VERSION ? data.payments : undefined;
    if (!isUnknownArray(items)) return { payments: [], isIntact: false };

    const seen = new Set<string>();
    const payments: Payment[] = [];
    for (const item of items) {
      if (!isPaymentRecord(item) || seen.has(item.id)) continue;
      seen.add(item.id);
      payments.push(toEntity(item));
    }

    return { payments, isIntact: payments.length === items.length };
  }

  private async recoverFromCorruption(raw: string, recovered: ReadonlyArray<Payment>): Promise<void> {
    try {
      await this.storage.setItem(`${this.storageKey}${BACKUP_KEY_SEGMENT}${this.now().getTime()}`, raw);
      await this.persist(recovered);
    } catch {
      // Yedekleme başarısızsa orijinal veri olduğu gibi korunur.
    }
  }

  private async persist(payments: ReadonlyArray<Payment>): Promise<void> {
    const store: PaymentStoreV1 = { version: STORE_VERSION, payments: payments.map(toRecord) };
    try {
      await this.storage.setItem(this.storageKey, JSON.stringify(store));
    } catch (error) {
      throw new PaymentPersistenceError('Ödemeler kaydedilemedi. Lütfen tekrar deneyin.', error);
    }
  }

  private nextUniqueId(payments: ReadonlyArray<Payment>): string {
    const existing = new Set(payments.map((payment) => payment.id));
    for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt += 1) {
      const id = this.generateId();
      if (!existing.has(id)) return id;
    }
    throw new PaymentPersistenceError('Benzersiz kimlik üretilemedi.', null);
  }
}
