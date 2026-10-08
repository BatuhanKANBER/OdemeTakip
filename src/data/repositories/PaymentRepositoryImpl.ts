import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  PaymentValidationError,
  applyPaymentChanges,
  createPayment,
  getYearMonth,
  hasValidationErrors,
  isPaymentCategory,
  isPaymentStatus,
  isRepeatMonths,
  isValidIsoDate,
  parseYearMonthKey,
  toYearMonthKey,
  validatePaymentInput,
  type IsoDate,
  type IsoDateTime,
  type MinorUnits,
  type MonthKey,
  type PaidMonthChange,
  type Payment,
  type PaymentCategory,
  type PaymentChanges,
  type PaymentInput,
  type RepeatMonths,
} from '../../domain/entities/Payment';
import { PersistenceError } from '../../domain/errors';
import { PaymentNotFoundError, type IPaymentRepository } from '../../domain/repositories/IPaymentRepository';
import { isRecord, isUnknownArray, parseJson, type JsonRecord } from '../storage/json';
import type { EnumerableKeyValueStorage } from '../storage/KeyValueStorage';

export interface PaymentRepositoryOptions {
  readonly storage?: EnumerableKeyValueStorage;
  readonly storageKey?: string;
  readonly generateId?: () => string;
  readonly now?: () => Date;
}

interface PaymentRecordV2 {
  readonly id: string;
  readonly name: string;
  readonly amount: MinorUnits;
  readonly category: PaymentCategory;
  readonly firstDueDate: IsoDate;
  readonly repeatMonths: RepeatMonths;
  readonly paidMonths: Readonly<Record<MonthKey, IsoDateTime>>;
  readonly createdAt: IsoDateTime;
  readonly updatedAt: IsoDateTime;
}

interface PaymentStoreV2 {
  readonly version: typeof STORE_VERSION;
  readonly payments: ReadonlyArray<PaymentRecordV2>;
}

interface DeserializeResult {
  readonly payments: ReadonlyArray<Payment>;
  readonly isIntact: boolean;
  /** Eski sürümden çevrildi; yeni biçimde yeniden yazılmalı. */
  readonly isMigrated: boolean;
}

interface Mutation<T> {
  readonly next: ReadonlyArray<Payment>;
  readonly result: T;
}

const STORE_VERSION = 2;
const DEFAULT_STORAGE_KEY = '@odemetakip/payments';
const BACKUP_KEY_SEGMENT = ':backup:';
const MAX_ID_ATTEMPTS = 5;

const noop = (): void => undefined;

const defaultGenerateId = (): string =>
  `pay_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

function isIsoDateTime(value: unknown): value is IsoDateTime {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function hasCommonFields(value: JsonRecord): boolean {
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    typeof value.amount === 'number' &&
    Number.isSafeInteger(value.amount) &&
    isPaymentCategory(value.category) &&
    isIsoDateTime(value.createdAt) &&
    isIsoDateTime(value.updatedAt)
  );
}

function isPaidMonths(value: unknown): value is Readonly<Record<MonthKey, IsoDateTime>> {
  return (
    isRecord(value) &&
    Object.entries(value).every(([key, paidAt]) => parseYearMonthKey(key) !== null && isIsoDateTime(paidAt))
  );
}

function isPaymentRecordV2(value: unknown): value is PaymentRecordV2 {
  return (
    isRecord(value) &&
    hasCommonFields(value) &&
    isValidIsoDate(value.firstDueDate) &&
    isRepeatMonths(value.repeatMonths) &&
    isPaidMonths(value.paidMonths)
  );
}

/** Sürüm 1: her kayıt tek bir aya ait, durum kaydın kendisinde. */
function migrateRecordV1(value: unknown): PaymentRecordV2 | null {
  if (!isRecord(value) || !hasCommonFields(value)) return null;
  const { id, name, amount, category, dueDate, status, paidAt, createdAt, updatedAt } = value;
  if (!isValidIsoDate(dueDate) || !isPaymentStatus(status)) return null;
  if (typeof id !== 'string' || typeof name !== 'string' || typeof amount !== 'number') return null;
  if (!isPaymentCategory(category) || !isIsoDateTime(createdAt) || !isIsoDateTime(updatedAt)) return null;

  const month = getYearMonth(dueDate);
  const paidMonths: Record<MonthKey, IsoDateTime> = {};
  if (status === 'PAID' && month !== null) paidMonths[toYearMonthKey(month)] = isIsoDateTime(paidAt) ? paidAt : updatedAt;
  return { id, name, amount, category, firstDueDate: dueDate, repeatMonths: 1, paidMonths, createdAt, updatedAt };
}

const toEntity = (record: PaymentRecordV2): Payment => ({
  id: record.id,
  name: record.name,
  amount: record.amount,
  category: record.category,
  firstDueDate: record.firstDueDate,
  repeatMonths: record.repeatMonths,
  paidMonths: { ...record.paidMonths },
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

const toRecord = (payment: Payment): PaymentRecordV2 => ({
  id: payment.id,
  name: payment.name,
  amount: payment.amount,
  category: payment.category,
  firstDueDate: payment.firstDueDate,
  repeatMonths: payment.repeatMonths,
  paidMonths: { ...payment.paidMonths },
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

  create(input: PaymentInput, paid?: PaidMonthChange): Promise<Payment> {
    return this.mutate((payments) => {
      const payment = createPayment(input, { id: this.nextUniqueId(payments), now: this.now() }, paid);
      return { next: [...payments, payment], result: payment };
    });
  }

  update(id: string, changes: PaymentChanges, paid?: PaidMonthChange): Promise<Payment> {
    return this.mutate((payments) => {
      const current = payments.find((payment) => payment.id === id);
      if (current === undefined) throw new PaymentNotFoundError(id);
      const updated = applyPaymentChanges(current, changes, this.now(), paid);
      return {
        next: payments.map((payment) => (payment.id === id ? updated : payment)),
        result: updated,
      };
    });
  }

  setPaidMonth(id: string, change: PaidMonthChange): Promise<Payment> {
    return this.update(id, {}, change);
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
        throw new PersistenceError('Ödemeler silinemedi. Tekrar dene.', error);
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
      throw new PersistenceError('Ödemeler okunamadı.', error);
    }

    if (raw === null) return [];

    const { payments, isIntact, isMigrated } = this.deserialize(raw);
    if (!isIntact || isMigrated) await this.backupAndRewrite(raw, payments);
    return payments;
  }

  private deserialize(raw: string): DeserializeResult {
    const data = parseJson(raw);
    const version = isRecord(data) ? data.version : undefined;
    const items = isRecord(data) ? data.payments : undefined;
    const isMigrated = version === 1;
    if ((version !== STORE_VERSION && !isMigrated) || !isUnknownArray(items)) {
      return { payments: [], isIntact: false, isMigrated: false };
    }

    const seen = new Set<string>();
    const payments: Payment[] = [];
    for (const item of items) {
      const record = isMigrated ? migrateRecordV1(item) : isPaymentRecordV2(item) ? item : null;
      if (record === null || seen.has(record.id)) continue;
      seen.add(record.id);
      payments.push(toEntity(record));
    }

    return { payments, isIntact: payments.length === items.length, isMigrated };
  }

  /** Okunamayan ya da eski sürümdeki ham veriyi yedekleyip yeni biçimde yazar. */
  private async backupAndRewrite(raw: string, recovered: ReadonlyArray<Payment>): Promise<void> {
    try {
      await this.storage.setItem(`${this.storageKey}${BACKUP_KEY_SEGMENT}${this.now().getTime()}`, raw);
      await this.persist(recovered);
    } catch {
      // Yedekleme başarısızsa orijinal veri olduğu gibi korunur.
    }
  }

  private async persist(payments: ReadonlyArray<Payment>): Promise<void> {
    const store: PaymentStoreV2 = { version: STORE_VERSION, payments: payments.map(toRecord) };
    try {
      await this.storage.setItem(this.storageKey, JSON.stringify(store));
    } catch (error) {
      throw new PersistenceError('Değişiklik kaydedilemedi. Tekrar dene.', error);
    }
  }

  private nextUniqueId(payments: ReadonlyArray<Payment>): string {
    const existing = new Set(payments.map((payment) => payment.id));
    for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt += 1) {
      const id = this.generateId();
      if (!existing.has(id)) return id;
    }
    throw new PersistenceError('Benzersiz kimlik üretilemedi.', null);
  }
}
