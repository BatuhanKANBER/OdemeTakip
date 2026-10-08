import {
  MAX_REPEAT_MONTHS,
  daysBetween,
  getLastMonth,
  getYearMonth,
  parseIsoDate,
  type IsoDate,
  type PaymentOccurrence,
  type PaymentStatus,
  type RepeatMonths,
  type YearMonth,
} from '../../domain/entities/Payment';
import type { Tone } from '../theme/theme';


export interface DueDescription {
  readonly label: string;
  readonly tone: Tone;
}

const MONTH_NAMES: ReadonlyArray<string> = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const WEEKDAY_NAMES: ReadonlyArray<string> = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];

const monthName = (month: number): string => MONTH_NAMES[month - 1] ?? '';

export function formatMonthLabel({ year, month }: YearMonth): string {
  return `${monthName(month)} ${year}`;
}

/** { hour: 9, minute: 5 } → "09:05" */
export function formatClock({ hour, minute }: { readonly hour: number; readonly minute: number }): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** "15 Ekim" */
export function formatDayMonth(value: IsoDate): string {
  const date = parseIsoDate(value);
  return date === null ? value : `${date.getDate()} ${monthName(date.getMonth() + 1)}`;
}

/** "15 Ekim 2026, Perşembe"; `withYear: false` → "15 Ekim, Perşembe" */
export function formatWeekdayDate(value: IsoDate, { withYear = true }: { readonly withYear?: boolean } = {}): string {
  const date = parseIsoDate(value);
  if (date === null) return value;
  const year = withYear ? ` ${date.getFullYear()}` : '';
  return `${date.getDate()} ${monthName(date.getMonth() + 1)}${year}, ${WEEKDAY_NAMES[date.getDay()] ?? ''}`;
}

export function describeDue(
  { status, dueDate }: { readonly status: PaymentStatus; readonly dueDate: IsoDate },
  today: IsoDate,
): DueDescription {
  if (status === 'PAID') return { label: 'Ödendi', tone: 'success' };
  const days = daysBetween(today, dueDate);
  if (days === null) return { label: 'Bekliyor', tone: 'neutral' };
  if (days < 0) return { label: `${Math.abs(days)} gün gecikti`, tone: 'danger' };
  if (days === 0) return { label: 'Bugün son gün', tone: 'warning' };
  if (days === 1) return { label: 'Yarın son gün', tone: 'warning' };
  if (days <= 3) return { label: `${days} gün kaldı`, tone: 'warning' };
  return { label: `${days} gün kaldı`, tone: 'neutral' };
}

/** Bugüne göre göreli gün: "Bugün", "Yarın", "5 gün sonra", "2 gün önce" */
export function formatRelativeDay(value: IsoDate, today: IsoDate): string {
  const days = daysBetween(today, value);
  if (days === null) return '';
  if (days === 0) return 'Bugün';
  if (days === 1) return 'Yarın';
  if (days === -1) return 'Dün';
  return days > 0 ? `${days} gün sonra` : `${Math.abs(days)} gün önce`;
}

// ---------------------------------------------------------------------------
// Yüzde
// ---------------------------------------------------------------------------

// İyelik eki, sayının okunuşundaki son kelimeye göre belirlenir.
// 0 sıfır·ı, 1 bir·i, 2 iki·si, 3 üç·ü, 4 dört·ü, 5 beş·i, 6 altı·sı, 7 yedi·si, 8 sekiz·i, 9 dokuz·u
const UNIT_SUFFIXES: ReadonlyArray<string> = ['ı', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'];
// 10 on·u, 20 yirmi·si, 30 otuz·u, 40 kırk·ı, 50 elli·si, 60 altmış·ı, 70 yetmiş·i, 80 seksen·i, 90 doksan·ı
const TEN_SUFFIXES: ReadonlyArray<string> = ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'];
const HUNDRED_SUFFIX = 'ü';
const THOUSAND_SUFFIX = 'i';

function possessiveSuffix(digits: string): string {
  const value = digits.replace(/^0+(?=\d)/, '');
  const unit = Number(value.at(-1) ?? '0');
  if (unit !== 0 || value === '0') return UNIT_SUFFIXES[unit] ?? 'i';
  const ten = Number(value.at(-2) ?? '0');
  if (ten !== 0) return TEN_SUFFIXES[ten] ?? 'i';
  return value.length === 3 || value.at(-3) !== '0' ? HUNDRED_SUFFIX : THOUSAND_SUFFIX;
}

/** 0.065 → "%6,5", 0.45 → "%45" */
export function formatPercent(ratio: number): string {
  const percent = Math.max(0, ratio * 100);
  if (percent > 0 && percent < 0.1) return '%0,1';
  const fixed = percent.toFixed(percent < 10 ? 1 : 0).replace(/\.0$/, '');
  return `%${fixed.replace('.', ',')}`;
}

/** 0.45 → "%45'i", 0.36 → "%36'sı", 0.065 → "%6,5'i" */
export function formatPercentPossessive(ratio: number): string {
  const text = formatPercent(ratio);
  const [integerPart = '0', fractionPart] = text.slice(1).split(',');
  return `${text}'${possessiveSuffix(fractionPart ?? integerPart)}`;
}

// ---------------------------------------------------------------------------
// Tekrar
// ---------------------------------------------------------------------------

export interface RepeatOption {
  readonly value: RepeatMonths;
  readonly label: string;
}

/** Tek sefer, 2–12 ay ve her ay. */
export const REPEAT_OPTIONS: ReadonlyArray<RepeatOption> = [
  { value: 1, label: 'Tek sefer' },
  ...Array.from({ length: MAX_REPEAT_MONTHS - 1 }, (_, index) => ({ value: index + 2, label: `${index + 2} ay` })),
  { value: null, label: 'Her ay' },
];

/** Listede gösterilecek kısa tekrar bilgisi: "3/5", "Her ay"; tek seferlikse `null`. */
export function formatRepeatProgress({ index, total }: Pick<PaymentOccurrence, 'index' | 'total'>): string | null {
  if (total === null) return 'Her ay';
  return total > 1 ? `${index}/${total}` : null;
}

/** Formdaki seçimin açıklaması: "Ekim 2026 – Şubat 2027 · 5 ay". */
export function describeRepeat(firstDueDate: IsoDate, repeatMonths: RepeatMonths): string {
  const start = getYearMonth(firstDueDate);
  if (start === null) return '';
  if (repeatMonths === null) return `${formatMonthLabel(start)} itibarıyla her ay`;
  if (repeatMonths === 1) return `Yalnızca ${formatMonthLabel(start)}`;
  const last = getLastMonth({ firstDueDate, repeatMonths });
  return last === null ? '' : `${formatMonthLabel(start)} – ${formatMonthLabel(last)} · ${repeatMonths} ay`;
}
