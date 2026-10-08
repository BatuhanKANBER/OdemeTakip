import type { Salary, SalaryInput } from '../entities/Salary';

export interface ISalaryRepository {
  /** Kayıt yoksa veya okunamıyorsa `null`. @throws SalaryPersistenceError */
  get(): Promise<Salary | null>;
  /** @throws SalaryValidationError | SalaryPersistenceError */
  save(input: SalaryInput): Promise<Salary>;
  /** @throws SalaryPersistenceError */
  clear(): Promise<void>;
}

export class SalaryPersistenceError extends Error {
  readonly originalError: unknown;

  constructor(message: string, originalError: unknown) {
    super(message);
    this.name = 'SalaryPersistenceError';
    this.originalError = originalError;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
