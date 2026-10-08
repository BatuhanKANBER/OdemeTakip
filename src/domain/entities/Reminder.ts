import { addDays, parseIsoDate, type Payment } from './Payment';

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
  readonly payment: Payment;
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

export function isValidReminderTime({ hour, minute }: ReminderTime): boolean {
  return Number.isInteger(hour) && Number.isInteger(minute) && hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

/** Ödemenin hatırlatma anı (yerel saat); tarih geçersizse `null`. */
export function getReminderTime(payment: Payment, { hour, minute }: ReminderTime): Date | null {
  const reminderDay = addDays(payment.dueDate, -REMINDER_DAYS_BEFORE);
  const date = reminderDay === null ? null : parseIsoDate(reminderDay);
  if (date === null) return null;
  date.setHours(hour, minute, 0, 0);
  return date;
}

/**
 * Bekleyen ve hatırlatma anı henüz gelmemiş ödemeleri en yakından başlayarak sıralar.
 * Ödenmiş veya hatırlatma anı geçmiş ödemeler için bildirim planlanmaz.
 */
export function planReminders(
  payments: ReadonlyArray<Payment>,
  time: ReminderTime,
  now: Date,
  limit: number = MAX_SCHEDULED_REMINDERS,
): ReadonlyArray<PlannedReminder> {
  const planned: PlannedReminder[] = [];
  for (const payment of payments) {
    if (payment.status !== 'PENDING') continue;
    const triggerAt = getReminderTime(payment, time);
    if (triggerAt !== null && triggerAt.getTime() > now.getTime()) planned.push({ payment, triggerAt });
  }
  return planned.sort((a, b) => a.triggerAt.getTime() - b.triggerAt.getTime()).slice(0, limit);
}
