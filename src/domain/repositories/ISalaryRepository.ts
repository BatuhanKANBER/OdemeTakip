import type { Salary, SalaryInput } from '../entities/Salary';

export interface ISalaryRepository {
  /** Kayıt yoksa veya okunamıyorsa `null`. @throws PersistenceError */
  get(): Promise<Salary | null>;
  /** @throws SalaryValidationError | PersistenceError */
  save(input: SalaryInput): Promise<Salary>;
  /** @throws PersistenceError */
  clear(): Promise<void>;
}
