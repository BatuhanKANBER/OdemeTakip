import {
  addDays,
  getCurrentYearMonth,
  getOccurrence,
  parseIsoDate,
  shiftYearMonth,
  type IsoDate,
  type Payment,
  type PaymentOccurrence,
} from './Payment';

export interface ReminderTime {
  /** 0–23 */
  readonly hour: number;
  /** 0–59 */
  readonly minute: number;
}

export interface ReminderSettings extends ReminderTime {
  readonly enabled: boolean;
  /** İzin bir kez soruldu mu; tekrar tekrar sormamak için. */
  readonly permissionPrompted: boolean;
}

export interface PlannedReminder {
  readonly occurrence: PaymentOccurrence;
  readonly triggerAt: Date;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  hour: 9,
  minute: 0,
  permissionPrompted: false,
};

/** Son ödeme gününden kaç gün önce hatırlatılır. */
export const REMINDER_DAYS_BEFORE = 1;

/** iOS en fazla 64 bekleyen yerel bildirime izin verir; pay bırakılır. */
export const MAX_SCHEDULED_REMINDERS = 60;

/** Tekrarlayan ödemeler için kaç ay ilerisi planlanır; uygulama her açıldığında yenilenir. */
export const REMINDER_HORIZON_MONTHS = 12;

export function isValidReminderTime({ hour, minute }: ReminderTime): boolean {
  return Number.isInteger(hour) && Number.isInteger(minute) && hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

/** Son ödeme tarihine göre hatırlatma anı (yerel saat); tarih geçersizse `null`. */
export function getReminderTime(dueDate: IsoDate, { hour, minute }: ReminderTime): Date | null {
  const reminderDay = addDays(dueDate, -REMINDER_DAYS_BEFORE);
  const date = reminderDay === null ? null : parseIsoDate(reminderDay);
  if (date === null) return null;
  date.setHours(hour, minute, 0, 0);
  return date;
}

/**
 * Önümüzdeki aylardaki bekleyen örnekleri, hatırlatma anı henüz gelmemişse en yakından başlayarak sıralar.
 * Ödenmiş aylar ve hatırlatma anı geçmiş örnekler için bildirim planlanmaz.
 */
export function planReminders(
  payments: ReadonlyArray<Payment>,
  time: ReminderTime,
  now: Date,
  limit: number = MAX_SCHEDULED_REMINDERS,
): ReadonlyArray<PlannedReminder> {
  const currentMonth = getCurrentYearMonth(now);
  const planned: PlannedReminder[] = [];
  for (const payment of payments) {
    for (let offset = 0; offset <= REMINDER_HORIZON_MONTHS; offset += 1) {
      const occurrence = getOccurrence(payment, shiftYearMonth(currentMonth, offset));
      if (occurrence === null || occurrence.status !== 'PENDING') continue;
      const triggerAt = getReminderTime(occurrence.dueDate, time);
      if (triggerAt !== null && triggerAt.getTime() > now.getTime()) planned.push({ occurrence, triggerAt });
    }
  }
  return planned.sort((a, b) => a.triggerAt.getTime() - b.triggerAt.getTime()).slice(0, limit);
}
