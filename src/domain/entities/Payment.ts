export type PaymentStatus = 'PENDING' | 'PAID';

export type PaymentCategory =
  | 'UTILITY'
  | 'RENT'
  | 'CREDIT_CARD'
  | 'LOAN'
  | 'SUBSCRIPTION'
  | 'INSURANCE'
  | 'EDUCATION'
  | 'TAX'
  | 'OTHER';

export type PaymentStatusFilter = PaymentStatus | 'ALL';

/** Kuruş cinsinden tam sayı (1 TL = 100). */
export type MinorUnits = number;

/** Yerel takvim tarihi: `YYYY-MM-DD`. */
export type IsoDate = string;

/** ISO 8601 zaman damgası. */
export type IsoDateTime = string;

export interface YearMonth {
  readonly year: number;
  /** 1–12 */
  readonly month: number;
}

export interface Payment {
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

export interface PaymentInput {
  readonly name: string;
  readonly amount: MinorUnits;
  readonly dueDate: IsoDate;
  readonly category: PaymentCategory;
  readonly status: PaymentStatus;
}

export type PaymentChanges = Partial<PaymentInput>;

export type PaymentField = keyof PaymentInput;

export type PaymentValidationErrors = Readonly<Partial<Record<PaymentField, string>>>;

export interface PaymentFilter {
  readonly month: YearMonth;
  readonly status: PaymentStatusFilter;
}

export interface MonthlySummary {
  readonly month: YearMonth;
  readonly totalAmount: MinorUnits;
  readonly paidAmount: MinorUnits;
  readonly remainingAmount: MinorUnits;
  readonly overdueAmount: MinorUnits;
  readonly totalCount: number;
  readonly paidCount: number;
  readonly pendingCount: number;
  readonly overdueCount: number;
}

export interface PaymentCreationContext {
  readonly id: string;
  readonly now: Date;
}

export const PAYMENT_STATUSES: ReadonlyArray<PaymentStatus> = ['PENDING', 'PAID'];

export const PAYMENT_CATEGORIES: ReadonlyArray<PaymentCategory> = [
  'UTILITY',
  'RENT',
  'CREDIT_CARD',
  'LOAN',
  'SUBSCRIPTION',
  'INSURANCE',
  'EDUCATION',
  'TAX',
  'OTHER',
];

export const PAYMENT_STATUS_LABELS: Readonly<Record<PaymentStatus, string>> = {
  PENDING: 'Bekliyor',
  PAID: 'Ödendi',
};

export const PAYMENT_CATEGORY_LABELS: Readonly<Record<PaymentCategory, string>> = {
  UTILITY: 'Fatura',
  RENT: 'Kira',
  CREDIT_CARD: 'Kredi Kartı',
  LOAN: 'Kredi',
  SUBSCRIPTION: 'Abonelik',
  INSURANCE: 'Sigorta',
  EDUCATION: 'Eğitim',
  TAX: 'Vergi',
  OTHER: 'Diğer',
};

export const PAYMENT_NAME_MAX_LENGTH = 60;
export const PAYMENT_AMOUNT_MAX: MinorUnits = 100_000_000_000;

export class PaymentValidationError extends Error {
  readonly errors: PaymentValidationErrors;

  constructor(errors: PaymentValidationErrors) {
    const messages = Object.values(errors).filter(
      (message): message is string => typeof message === 'string',
    );
    super(messages.length > 0 ? messages.join('\n') : 'Geçersiz ödeme bilgisi.');
    this.name = 'PaymentValidationError';
    this.errors = errors;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return PAYMENT_STATUSES.some((status) => status === value);
}

export function isPaymentCategory(value: unknown): value is PaymentCategory {
  return PAYMENT_CATEGORIES.some((category) => category === value);
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const pad = (value: number, length = 2): string => String(value).padStart(length, '0');

function parseDateParts(value: string): DateParts | null {
  const match = ISO_DATE_PATTERN.exec(value);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth({ year, month })) return null;
  return { year, month, day };
}

export function daysInMonth({ year, month }: YearMonth): number {
  return new Date(year, month, 0).getDate();
}

export function isValidIsoDate(value: unknown): value is IsoDate {
  return typeof value === 'string' && parseDateParts(value) !== null;
}

export function toIsoDate(date: Date): IsoDate {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseIsoDate(value: IsoDate): Date | null {
  const parts = parseDateParts(value);
  return parts === null ? null : new Date(parts.year, parts.month - 1, parts.day);
}

export function formatDisplayDate(value: IsoDate): string {
  const parts = parseDateParts(value);
  return parts === null ? value : `${pad(parts.day)}.${pad(parts.month)}.${parts.year}`;
}

export function daysBetween(from: IsoDate, to: IsoDate): number | null {
  const a = parseDateParts(from);
  const b = parseDateParts(to);
  if (a === null || b === null) return null;
  const diff = Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day);
  return Math.round(diff / MS_PER_DAY);
}

export function addDays(value: IsoDate, days: number): IsoDate | null {
  const parts = parseDateParts(value);
  return parts === null ? null : toIsoDate(new Date(parts.year, parts.month - 1, parts.day + days));
}

export function endOfMonth(month: YearMonth): IsoDate {
  return `${pad(month.year, 4)}-${pad(month.month)}-${pad(daysInMonth(month))}`;
}

export function getYearMonth(value: IsoDate): YearMonth | null {
  const parts = parseDateParts(value);
  return parts === null ? null : { year: parts.year, month: parts.month };
}

export function getCurrentYearMonth(now: Date = new Date()): YearMonth {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function shiftYearMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 };
}

export function isSameYearMonth(a: YearMonth, b: YearMonth): boolean {
  return a.year === b.year && a.month === b.month;
}

export function toYearMonthKey({ year, month }: YearMonth): string {
  return `${pad(year, 4)}-${pad(month)}`;
}

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

const NORMALIZED_AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const AMOUNT_CHARACTERS_PATTERN = /^[\d.,]+$/;

function normalizeDecimalSeparator(value: string): string | null {
  if (!AMOUNT_CHARACTERS_PATTERN.test(value)) return null;

  const lastComma = value.lastIndexOf(',');
  const lastDot = value.lastIndexOf('.');
  if (lastComma === -1 && lastDot === -1) return value;

  if (lastComma !== -1 && lastDot !== -1) {
    const decimal = lastComma > lastDot ? ',' : '.';
    const group = decimal === ',' ? '.' : ',';
    return value.split(group).join('').replace(decimal, '.');
  }

  const separator = lastComma !== -1 ? ',' : '.';
  const segments = value.split(separator);
  if (segments.length > 2) return segments.join('');

  const fractionLength = value.length - value.indexOf(separator) - 1;
  if (separator === '.' && fractionLength === 3) return segments.join('');

  return value.replace(separator, '.');
}

/** "1.250,50" | "1250,5" | "1250.50" | "1.250" → kuruş */
export function parseMoney(input: string): MinorUnits | null {
  const compact = input.replace(/\s|₺|TL/gi, '');
  if (compact.length === 0) return null;

  const normalized = normalizeDecimalSeparator(compact);
  if (normalized === null || !NORMALIZED_AMOUNT_PATTERN.test(normalized)) return null;

  const [integerPart, fractionPart = ''] = normalized.split('.');
  const minor = Number(integerPart) * 100 + Number(fractionPart.padEnd(2, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function formatMoney(amount: MinorUnits): string {
  const sign = amount < 0 ? '-' : '';
  const absolute = Math.abs(Math.round(amount));
  const integer = Math.floor(absolute / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${integer},${pad(absolute % 100)} ₺`;
}

/** Form alanı için gruplanmamış gösterim: 125050 → "1250,50", 125000 → "1250" */
export function formatMoneyInput(amount: MinorUnits): string {
  const absolute = Math.abs(Math.round(amount));
  const integer = Math.floor(absolute / 100);
  const fraction = absolute % 100;
  return fraction === 0 ? String(integer) : `${integer},${pad(fraction)}`;
}

// ---------------------------------------------------------------------------
// Validation & factories
// ---------------------------------------------------------------------------

export function validatePaymentInput(input: PaymentInput): PaymentValidationErrors {
  const errors: Partial<Record<PaymentField, string>> = {};
  const name = input.name.trim();

  if (name.length === 0) {
    errors.name = 'Ödeme adı zorunludur.';
  } else if (name.length > PAYMENT_NAME_MAX_LENGTH) {
    errors.name = `Ödeme adı en fazla ${PAYMENT_NAME_MAX_LENGTH} karakter olabilir.`;
  }

  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    errors.amount = 'Tutar sıfırdan büyük olmalıdır.';
  } else if (input.amount > PAYMENT_AMOUNT_MAX) {
    errors.amount = 'Tutar izin verilen üst sınırı aşıyor.';
  }

  if (!isValidIsoDate(input.dueDate)) errors.dueDate = 'Geçerli bir son ödeme tarihi seçin.';
  if (!isPaymentCategory(input.category)) errors.category = 'Geçerli bir kategori seçin.';
  if (!isPaymentStatus(input.status)) errors.status = 'Geçerli bir ödeme durumu seçin.';

  return errors;
}

export function hasValidationErrors(errors: PaymentValidationErrors): boolean {
  return Object.values(errors).some((message) => message !== undefined);
}

function normalizeInput(input: PaymentInput): PaymentInput {
  const normalized: PaymentInput = {
    name: input.name.trim().replace(/\s+/g, ' '),
    amount: input.amount,
    dueDate: input.dueDate,
    category: input.category,
    status: input.status,
  };
  const errors = validatePaymentInput(normalized);
  if (hasValidationErrors(errors)) throw new PaymentValidationError(errors);
  return normalized;
}

export function createPayment(input: PaymentInput, { id, now }: PaymentCreationContext): Payment {
  const valid = normalizeInput(input);
  const timestamp = now.toISOString();
  return {
    id,
    ...valid,
    paidAt: valid.status === 'PAID' ? timestamp : null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function applyPaymentChanges(payment: Payment, changes: PaymentChanges, now: Date): Payment {
  const valid = normalizeInput({
    name: changes.name ?? payment.name,
    amount: changes.amount ?? payment.amount,
    dueDate: changes.dueDate ?? payment.dueDate,
    category: changes.category ?? payment.category,
    status: changes.status ?? payment.status,
  });
  const timestamp = now.toISOString();
  const paidAt =
    valid.status === 'PAID' ? (payment.status === 'PAID' ? payment.paidAt ?? timestamp : timestamp) : null;

  return { ...payment, ...valid, paidAt, updatedAt: timestamp };
}

export function getToggledStatus(status: PaymentStatus): PaymentStatus {
  return status === 'PAID' ? 'PENDING' : 'PAID';
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function isPaymentInMonth(payment: Payment, month: YearMonth): boolean {
  return payment.dueDate.startsWith(`${toYearMonthKey(month)}-`);
}

export function isPaymentOverdue(payment: Payment, today: IsoDate): boolean {
  return payment.status === 'PENDING' && payment.dueDate < today;
}

export function comparePayments(a: Payment, b: Payment): number {
  if (a.status !== b.status) return a.status === 'PENDING' ? -1 : 1;
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  return a.name.localeCompare(b.name, 'tr');
}

export function filterPayments(
  payments: ReadonlyArray<Payment>,
  { month, status }: PaymentFilter,
): ReadonlyArray<Payment> {
  return payments
    .filter((payment) => isPaymentInMonth(payment, month) && (status === 'ALL' || payment.status === status))
    .sort(comparePayments);
}

export function calculateMonthlySummary(
  payments: ReadonlyArray<Payment>,
  month: YearMonth,
  today: IsoDate,
): MonthlySummary {
  let totalAmount = 0;
  let paidAmount = 0;
  let overdueAmount = 0;
  let totalCount = 0;
  let paidCount = 0;
  let overdueCount = 0;

  for (const payment of payments) {
    if (!isPaymentInMonth(payment, month)) continue;
    totalAmount += payment.amount;
    totalCount += 1;
    if (payment.status === 'PAID') {
      paidAmount += payment.amount;
      paidCount += 1;
    } else if (isPaymentOverdue(payment, today)) {
      overdueAmount += payment.amount;
      overdueCount += 1;
    }
  }

  return {
    month,
    totalAmount,
    paidAmount,
    remainingAmount: totalAmount - paidAmount,
    overdueAmount,
    totalCount,
    paidCount,
    pendingCount: totalCount - paidCount,
    overdueCount,
  };
}
