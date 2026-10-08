import { DomainError } from '../errors';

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

/** Kaç ay tekrarlanacağı: 1 = tek seferlik, 2–12 = o kadar ay, `null` = her ay (süresiz). */
export type RepeatMonths = number | null;

/** Ay anahtarı: `YYYY-MM`. */
export type MonthKey = string;

export const MAX_REPEAT_MONTHS = 12;

/** Tek seferlik ya da aylık tekrarlanan bir ödeme planı. */
export interface Payment {
  readonly id: string;
  readonly name: string;
  readonly amount: MinorUnits;
  readonly category: PaymentCategory;
  /** İlk ayın son ödeme tarihi; sonraki aylar aynı günü kullanır. */
  readonly firstDueDate: IsoDate;
  readonly repeatMonths: RepeatMonths;
  /** Ödendi işaretlenen aylar ve işaretlenme zamanı. */
  readonly paidMonths: Readonly<Record<MonthKey, IsoDateTime>>;
  readonly createdAt: IsoDateTime;
  readonly updatedAt: IsoDateTime;
}

export interface PaymentInput {
  readonly name: string;
  readonly amount: MinorUnits;
  readonly category: PaymentCategory;
  readonly firstDueDate: IsoDate;
  readonly repeatMonths: RepeatMonths;
}

export type PaymentChanges = Partial<PaymentInput>;

export type PaymentField = keyof PaymentInput;

export type PaymentValidationErrors = Readonly<Partial<Record<PaymentField, string>>>;

/** Bir ödemenin belirli bir aydaki örneği; listeler ve özetler bunun üzerinden çalışır. */
export interface PaymentOccurrence {
  /** `ödemeId@YYYY-MM` */
  readonly key: string;
  readonly payment: Payment;
  readonly month: YearMonth;
  readonly dueDate: IsoDate;
  readonly status: PaymentStatus;
  readonly paidAt: IsoDateTime | null;
  /** 1'den başlayan ay sırası. */
  readonly index: number;
  /** Toplam ay sayısı; süresizse `null`. */
  readonly total: number | null;
}

/** Bir ayın ödendi bilgisini değiştirme isteği. */
export interface PaidMonthChange {
  readonly month: YearMonth;
  readonly paid: boolean;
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

export class PaymentValidationError extends DomainError {
  readonly errors: PaymentValidationErrors;

  constructor(errors: PaymentValidationErrors) {
    const messages = Object.values(errors).filter(
      (message): message is string => typeof message === 'string',
    );
    super(messages.length > 0 ? messages.join('\n') : 'Ödeme bilgileri geçersiz.');
    this.errors = errors;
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

export function isRepeatMonths(value: unknown): value is RepeatMonths {
  return value === null || (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_REPEAT_MONTHS);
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

export function toYearMonthKey({ year, month }: YearMonth): MonthKey {
  return `${pad(year, 4)}-${pad(month)}`;
}

const MONTH_KEY_PATTERN = /^(\d{4})-(\d{2})$/;

export function parseYearMonthKey(key: string): YearMonth | null {
  const match = MONTH_KEY_PATTERN.exec(key);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year, month } : null;
}

/** `b`, `a`'dan kaç ay sonra (negatif olabilir). */
export function monthsBetween(a: YearMonth, b: YearMonth): number {
  return b.year * 12 + b.month - (a.year * 12 + a.month);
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
    errors.name = 'Ödeme adı gerekli.';
  } else if (name.length > PAYMENT_NAME_MAX_LENGTH) {
    errors.name = `En fazla ${PAYMENT_NAME_MAX_LENGTH} karakter.`;
  }

  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    errors.amount = 'Tutar sıfırdan büyük olmalı.';
  } else if (input.amount > PAYMENT_AMOUNT_MAX) {
    errors.amount = 'Tutar çok yüksek.';
  }

  if (!isValidIsoDate(input.firstDueDate)) errors.firstDueDate = 'Bir tarih seç.';
  if (!isPaymentCategory(input.category)) errors.category = 'Bir kategori seç.';
  if (!isRepeatMonths(input.repeatMonths)) errors.repeatMonths = 'Bir tekrar seç.';

  return errors;
}

export function hasValidationErrors(errors: PaymentValidationErrors): boolean {
  return Object.values(errors).some((message) => message !== undefined);
}

function normalizeInput(input: PaymentInput): PaymentInput {
  const normalized: PaymentInput = {
    name: input.name.trim().replace(/\s+/g, ' '),
    amount: input.amount,
    category: input.category,
    firstDueDate: input.firstDueDate,
    repeatMonths: input.repeatMonths,
  };
  const errors = validatePaymentInput(normalized);
  if (hasValidationErrors(errors)) throw new PaymentValidationError(errors);
  return normalized;
}

/** Ödemenin ilk ayından itibaren kaçıncı ayda olunduğu; aralık dışındaysa `null` (0'dan başlar). */
function getMonthOffset(payment: Pick<Payment, 'firstDueDate' | 'repeatMonths'>, month: YearMonth): number | null {
  const start = getYearMonth(payment.firstDueDate);
  if (start === null) return null;
  const offset = monthsBetween(start, month);
  if (offset < 0) return null;
  if (payment.repeatMonths !== null && offset >= payment.repeatMonths) return null;
  return offset;
}

/** Aralık dışına düşen ödendi kayıtlarını atar (ör. tekrar sayısı azaltıldığında). */
function prunePaidMonths(
  paidMonths: Readonly<Record<MonthKey, IsoDateTime>>,
  plan: Pick<Payment, 'firstDueDate' | 'repeatMonths'>,
): Readonly<Record<MonthKey, IsoDateTime>> {
  const kept: Record<MonthKey, IsoDateTime> = {};
  for (const [key, paidAt] of Object.entries(paidMonths)) {
    const month = parseYearMonthKey(key);
    if (month !== null && getMonthOffset(plan, month) !== null) kept[key] = paidAt;
  }
  return kept;
}

function withPaidMonth(payment: Payment, { month, paid }: PaidMonthChange, timestamp: IsoDateTime): Payment {
  if (getMonthOffset(payment, month) === null) return payment;
  const key = toYearMonthKey(month);
  const paidMonths: Record<MonthKey, IsoDateTime> = { ...payment.paidMonths };
  if (paid) paidMonths[key] = payment.paidMonths[key] ?? timestamp;
  else delete paidMonths[key];
  return { ...payment, paidMonths };
}

export function createPayment(
  input: PaymentInput,
  { id, now }: PaymentCreationContext,
  paid?: PaidMonthChange,
): Payment {
  const valid = normalizeInput(input);
  const timestamp = now.toISOString();
  const payment: Payment = { id, ...valid, paidMonths: {}, createdAt: timestamp, updatedAt: timestamp };
  return paid === undefined ? payment : withPaidMonth(payment, paid, timestamp);
}

export function applyPaymentChanges(
  payment: Payment,
  changes: PaymentChanges,
  now: Date,
  paid?: PaidMonthChange,
): Payment {
  const valid = normalizeInput({
    name: changes.name ?? payment.name,
    amount: changes.amount ?? payment.amount,
    category: changes.category ?? payment.category,
    firstDueDate: changes.firstDueDate ?? payment.firstDueDate,
    // `null` (her ay) geçerli bir değer olduğundan `??` kullanılamaz.
    repeatMonths: changes.repeatMonths !== undefined ? changes.repeatMonths : payment.repeatMonths,
  });
  const timestamp = now.toISOString();
  const updated: Payment = {
    ...payment,
    ...valid,
    paidMonths: prunePaidMonths(payment.paidMonths, valid),
    updatedAt: timestamp,
  };
  return paid === undefined ? updated : withPaidMonth(updated, paid, timestamp);
}

// ---------------------------------------------------------------------------
// Aylık örnekler
// ---------------------------------------------------------------------------

/** İlk tarihin gününü verilen aya taşır; ayın son gününü aşarsa son güne sabitler (31 → 28 Şubat). */
export function getDueDateInMonth(firstDueDate: IsoDate, month: YearMonth): IsoDate | null {
  const date = parseIsoDate(firstDueDate);
  if (date === null) return null;
  const day = Math.min(date.getDate(), daysInMonth(month));
  return `${pad(month.year, 4)}-${pad(month.month)}-${pad(day)}`;
}

/** Tekrarın son ayı; süresizse `null`. */
export function getLastMonth(payment: Pick<Payment, 'firstDueDate' | 'repeatMonths'>): YearMonth | null {
  const start = getYearMonth(payment.firstDueDate);
  if (start === null || payment.repeatMonths === null) return null;
  return shiftYearMonth(start, payment.repeatMonths - 1);
}

export function getOccurrence(payment: Payment, month: YearMonth): PaymentOccurrence | null {
  const offset = getMonthOffset(payment, month);
  const dueDate = offset === null ? null : getDueDateInMonth(payment.firstDueDate, month);
  if (offset === null || dueDate === null) return null;
  const key = toYearMonthKey(month);
  const paidAt = payment.paidMonths[key] ?? null;
  return {
    key: `${payment.id}@${key}`,
    payment,
    month,
    dueDate,
    status: paidAt === null ? 'PENDING' : 'PAID',
    paidAt,
    index: offset + 1,
    total: payment.repeatMonths,
  };
}

export function getOccurrencesInMonth(
  payments: ReadonlyArray<Payment>,
  month: YearMonth,
): ReadonlyArray<PaymentOccurrence> {
  const occurrences: PaymentOccurrence[] = [];
  for (const payment of payments) {
    const occurrence = getOccurrence(payment, month);
    if (occurrence !== null) occurrences.push(occurrence);
  }
  return occurrences.sort(compareOccurrences);
}

export function isOccurrenceOverdue(occurrence: PaymentOccurrence, today: IsoDate): boolean {
  return occurrence.status === 'PENDING' && occurrence.dueDate < today;
}

/** Bekleyenler önce, sonra tarihe ve ada göre. */
export function compareOccurrences(a: PaymentOccurrence, b: PaymentOccurrence): number {
  if (a.status !== b.status) return a.status === 'PENDING' ? -1 : 1;
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  return a.payment.name.localeCompare(b.payment.name, 'tr');
}

export function filterOccurrences(
  occurrences: ReadonlyArray<PaymentOccurrence>,
  status: PaymentStatusFilter,
): ReadonlyArray<PaymentOccurrence> {
  return status === 'ALL' ? occurrences : occurrences.filter((occurrence) => occurrence.status === status);
}

export function calculateMonthlySummary(
  occurrences: ReadonlyArray<PaymentOccurrence>,
  month: YearMonth,
  today: IsoDate,
): MonthlySummary {
  let totalAmount = 0;
  let paidAmount = 0;
  let overdueAmount = 0;
  let paidCount = 0;
  let overdueCount = 0;

  for (const occurrence of occurrences) {
    const { amount } = occurrence.payment;
    totalAmount += amount;
    if (occurrence.status === 'PAID') {
      paidAmount += amount;
      paidCount += 1;
    } else if (isOccurrenceOverdue(occurrence, today)) {
      overdueAmount += amount;
      overdueCount += 1;
    }
  }

  return {
    month,
    totalAmount,
    paidAmount,
    remainingAmount: totalAmount - paidAmount,
    overdueAmount,
    totalCount: occurrences.length,
    paidCount,
    pendingCount: occurrences.length - paidCount,
    overdueCount,
  };
}
