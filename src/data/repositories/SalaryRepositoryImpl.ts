import AsyncStorage from '@react-native-async-storage/async-storage';

import type { IsoDateTime, MinorUnits } from '../../domain/entities/Payment';
import { createSalary, validateSalaryInput, type Salary, type SalaryInput } from '../../domain/entities/Salary';
import { SalaryPersistenceError, type ISalaryRepository } from '../../domain/repositories/ISalaryRepository';
import type { KeyValueStorage } from '../storage/KeyValueStorage';

const STORE_VERSION = 1;
const DEFAULT_STORAGE_KEY = '@odemetakip/salary';

interface SalaryStoreV1 {
  readonly version: typeof STORE_VERSION;
  readonly monthlyAmount: MinorUnits;
  readonly updatedAt: IsoDateTime;
}

export interface SalaryRepositoryOptions {
  readonly storage?: KeyValueStorage;
  readonly storageKey?: string;
  readonly now?: () => Date;
}

function isSalaryStore(value: unknown): value is SalaryStoreV1 {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record: Record<string, unknown> = { ...value };
  return (
    record.version === STORE_VERSION &&
    typeof record.monthlyAmount === 'number' &&
    validateSalaryInput({ monthlyAmount: record.monthlyAmount }) === null &&
    typeof record.updatedAt === 'string' &&
    !Number.isNaN(Date.parse(record.updatedAt))
  );
}

export class SalaryRepositoryImpl implements ISalaryRepository {
  private readonly storage: KeyValueStorage;
  private readonly storageKey: string;
  private readonly now: () => Date;

  constructor(options: SalaryRepositoryOptions = {}) {
    this.storage = options.storage ?? AsyncStorage;
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.now = options.now ?? (() => new Date());
  }

  async get(): Promise<Salary | null> {
    let raw: string | null;
    try {
      raw = await this.storage.getItem(this.storageKey);
    } catch (error) {
      throw new SalaryPersistenceError('Maaş bilgisi okunamadı.', error);
    }
    if (raw === null) return null;

    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
    return isSalaryStore(data) ? { monthlyAmount: data.monthlyAmount, updatedAt: data.updatedAt } : null;
  }

  async save(input: SalaryInput): Promise<Salary> {
    const salary = createSalary(input, this.now());
    const store: SalaryStoreV1 = { version: STORE_VERSION, ...salary };
    try {
      await this.storage.setItem(this.storageKey, JSON.stringify(store));
    } catch (error) {
      throw new SalaryPersistenceError('Maaş bilgisi kaydedilemedi. Lütfen tekrar deneyin.', error);
    }
    return salary;
  }

  async clear(): Promise<void> {
    try {
      await this.storage.removeItem(this.storageKey);
    } catch (error) {
      throw new SalaryPersistenceError('Maaş bilgisi silinemedi. Lütfen tekrar deneyin.', error);
    }
  }
}
