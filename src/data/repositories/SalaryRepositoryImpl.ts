import AsyncStorage from '@react-native-async-storage/async-storage';

import { createSalary, validateSalaryInput, type Salary, type SalaryInput } from '../../domain/entities/Salary';
import { PersistenceError } from '../../domain/errors';
import type { ISalaryRepository } from '../../domain/repositories/ISalaryRepository';
import type { KeyValueStorage } from '../storage/KeyValueStorage';
import { VersionedJsonStore } from '../storage/VersionedJsonStore';

export interface SalaryRepositoryOptions {
  readonly storage?: KeyValueStorage;
  readonly storageKey?: string;
  readonly now?: () => Date;
}

export class SalaryRepositoryImpl implements ISalaryRepository {
  private readonly store: VersionedJsonStore<Salary>;
  private readonly now: () => Date;

  constructor(options: SalaryRepositoryOptions = {}) {
    this.now = options.now ?? (() => new Date());
    this.store = new VersionedJsonStore<Salary>({
      storage: options.storage ?? AsyncStorage,
      key: options.storageKey ?? '@odemetakip/salary',
      version: 1,
      decode: ({ monthlyAmount, updatedAt }) =>
        typeof monthlyAmount === 'number' &&
        validateSalaryInput({ monthlyAmount }) === null &&
        typeof updatedAt === 'string' &&
        !Number.isNaN(Date.parse(updatedAt))
          ? { monthlyAmount, updatedAt }
          : null,
      encode: ({ monthlyAmount, updatedAt }) => ({ monthlyAmount, updatedAt }),
    });
  }

  async get(): Promise<Salary | null> {
    try {
      return await this.store.read();
    } catch (error) {
      throw new PersistenceError('Maaş okunamadı.', error);
    }
  }

  async save(input: SalaryInput): Promise<Salary> {
    const salary = createSalary(input, this.now());
    try {
      await this.store.write(salary);
    } catch (error) {
      throw new PersistenceError('Maaş kaydedilemedi. Tekrar dene.', error);
    }
    return salary;
  }

  async clear(): Promise<void> {
    try {
      await this.store.clear();
    } catch (error) {
      throw new PersistenceError('Maaş silinemedi. Tekrar dene.', error);
    }
  }
}
