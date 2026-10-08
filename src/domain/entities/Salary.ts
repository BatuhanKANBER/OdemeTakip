import { PAYMENT_AMOUNT_MAX, type IsoDateTime, type MinorUnits, type MonthlySummary } from './Payment';

export interface Salary {
  /** Aylık net maaş, kuruş cinsinden. */
  readonly monthlyAmount: MinorUnits;
  readonly updatedAt: IsoDateTime;
}

export interface SalaryInput {
  readonly monthlyAmount: MinorUnits;
}

/** Ödemelerin maaşa oranına göre bütçe yükü. */
export type SalaryLoad = 'comfortable' | 'tight' | 'critical' | 'exceeded';

export interface SalaryBreakdown {
  readonly salary: MinorUnits;
  /** Ayın toplam ödemesi / maaş */
  readonly totalRatio: number;
  readonly paidRatio: number;
  readonly pendingRatio: number;
  /** Maaş − toplam ödeme; aşımda negatif. */
  readonly freeAmount: MinorUnits;
  readonly load: SalaryLoad;
}

export const SALARY_LOAD_THRESHOLDS = { tight: 0.5, critical: 0.8 } as const;

export class SalaryValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SalaryValidationError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function validateSalaryInput({ monthlyAmount }: SalaryInput): string | null {
  if (!Number.isSafeInteger(monthlyAmount) || monthlyAmount <= 0) return 'Maaş sıfırdan büyük olmalıdır.';
  if (monthlyAmount > PAYMENT_AMOUNT_MAX) return 'Maaş izin verilen üst sınırı aşıyor.';
  return null;
}

export function createSalary(input: SalaryInput, now: Date): Salary {
  const error = validateSalaryInput(input);
  if (error !== null) throw new SalaryValidationError(error);
  return { monthlyAmount: input.monthlyAmount, updatedAt: now.toISOString() };
}

export function shareOfSalary(amount: MinorUnits, salary: MinorUnits): number {
  return salary > 0 ? amount / salary : 0;
}

export function getSalaryLoad(ratio: number): SalaryLoad {
  if (ratio > 1) return 'exceeded';
  if (ratio > SALARY_LOAD_THRESHOLDS.critical) return 'critical';
  if (ratio > SALARY_LOAD_THRESHOLDS.tight) return 'tight';
  return 'comfortable';
}

export function calculateSalaryBreakdown(summary: MonthlySummary, salary: MinorUnits): SalaryBreakdown {
  const totalRatio = shareOfSalary(summary.totalAmount, salary);
  return {
    salary,
    totalRatio,
    paidRatio: shareOfSalary(summary.paidAmount, salary),
    pendingRatio: shareOfSalary(summary.remainingAmount, salary),
    freeAmount: salary - summary.totalAmount,
    load: getSalaryLoad(totalRatio),
  };
}
