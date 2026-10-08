import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import type {
  IReminderScheduler,
  ReminderNotification,
  ReminderOpenEvent,
  ReminderPermissionState,
} from '../../domain/services/IReminderScheduler';
import { isRecord } from '../storage/json';

const CHANNEL_ID = 'payment-reminders';
const IDENTIFIER_PREFIX = 'payment-reminder:';
const REMINDER_KIND = 'payment-reminder';

const noop = (): void => undefined;

function toPermissionState(response: Notifications.NotificationPermissionsStatus): ReminderPermissionState {
  return { status: response.status, canAskAgain: response.canAskAgain };
}

/** `expo-notifications` ile yerel hatırlatma planlayıcısı. */
export class ExpoReminderScheduler implements IReminderScheduler {
  private channelSetup: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private latest: ReadonlyArray<ReminderNotification> | null = null;
  private readonly handledResponses = new Set<string>();

  constructor() {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }

  async getPermission(): Promise<ReminderPermissionState> {
    return toPermissionState(await Notifications.getPermissionsAsync());
  }

  async requestPermission(): Promise<ReminderPermissionState> {
    // Android 13+ izin penceresini ancak bir bildirim kanalı varken gösterir.
    await this.ensureChannel();
    return toPermissionState(await Notifications.requestPermissionsAsync());
  }

  replaceAll(reminders: ReadonlyArray<ReminderNotification>): Promise<void> {
    // Art arda gelen isteklerde yalnızca en sonuncusu uygulanır.
    this.latest = reminders;
    const run = this.queue.then(async () => {
      const next = this.latest;
      if (next === null) return;
      this.latest = null;
      await this.ensureChannel();
      await this.cancelScheduledReminders();
      for (const reminder of next) await this.schedule(reminder);
    });
    this.queue = run.then(noop, noop);
    return run;
  }

  onReminderOpened(listener: (event: ReminderOpenEvent) => void): () => void {
    const handle = (response: Notifications.NotificationResponse): void => {
      const { identifier, content } = response.notification.request;
      if (this.handledResponses.has(identifier)) return;
      const data: unknown = content.data;
      if (!isRecord(data) || data.kind !== REMINDER_KIND) return;
      if (typeof data.paymentId !== 'string' || typeof data.dueDate !== 'string') return;
      this.handledResponses.add(identifier);
      listener({ paymentId: data.paymentId, dueDate: data.dueDate });
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    // Uygulama kapalıyken bildirime dokunulduysa açılış yanıtı burada gelir.
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response === null) return;
        handle(response);
        return Notifications.clearLastNotificationResponseAsync();
      })
      .catch(noop);

    return () => subscription.remove();
  }

  private ensureChannel(): Promise<void> {
    if (Platform.OS !== 'android') return Promise.resolve();
    this.channelSetup ??= Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Ödeme hatırlatıcıları',
      description: 'Son ödeme gününden önce gelen hatırlatmalar',
      importance: Notifications.AndroidImportance.HIGH,
    }).then(noop);
    return this.channelSetup;
  }

  private async cancelScheduledReminders(): Promise<void> {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((request) => request.identifier.startsWith(IDENTIFIER_PREFIX))
        .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
    );
  }

  private async schedule({ paymentId, dueDate, triggerAt, title, body }: ReminderNotification): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      identifier: `${IDENTIFIER_PREFIX}${paymentId}`,
      content: { title, body, data: { kind: REMINDER_KIND, paymentId, dueDate } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerAt, channelId: CHANNEL_ID },
    });
  }
}
