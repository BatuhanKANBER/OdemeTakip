export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export interface ReminderPermissionState {
  readonly status: ReminderPermission;
  /** `false` ise sistem izni artık soramaz; kullanıcı ayarlardan açmalı. */
  readonly canAskAgain: boolean;
}

export interface ReminderNotification {
  /** Ödeme ve ay bazında benzersiz kimlik. */
  readonly id: string;
  readonly paymentId: string;
  readonly dueDate: string;
  readonly triggerAt: Date;
  readonly title: string;
  readonly body: string;
}

export interface ReminderOpenEvent {
  readonly paymentId: string;
  readonly dueDate: string;
}

/** Yerel bildirim planlayıcısı (altyapıdan bağımsız sözleşme). */
export interface IReminderScheduler {
  getPermission(): Promise<ReminderPermissionState>;
  requestPermission(): Promise<ReminderPermissionState>;
  /** Uygulamanın planladığı tüm hatırlatmaları verilen listeyle değiştirir. */
  replaceAll(reminders: ReadonlyArray<ReminderNotification>): Promise<void>;
  /** Kullanıcı bir hatırlatmaya dokunduğunda çağrılır; aboneliği kaldıran fonksiyon döner. */
  onReminderOpened(listener: (event: ReminderOpenEvent) => void): () => void;
}
