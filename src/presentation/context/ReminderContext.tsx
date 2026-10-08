import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { PAYMENT_CATEGORY_LABELS, formatMoney, getYearMonth } from '../../domain/entities/Payment';
import {
  DEFAULT_REMINDER_SETTINGS,
  planReminders,
  type PlannedReminder,
  type ReminderSettings,
  type ReminderTime,
} from '../../domain/entities/Reminder';
import type { IReminderSettingsRepository } from '../../domain/repositories/IReminderSettingsRepository';
import type {
  IReminderScheduler,
  ReminderNotification,
  ReminderPermissionState,
} from '../../domain/services/IReminderScheduler';
import { useIsMountedRef } from '../hooks/useIsMountedRef';
import { usePersistedState } from '../hooks/usePersistedState';
import { usePaymentActions, usePaymentState } from './PaymentContext';

export interface ReminderContextValue {
  readonly settings: ReminderSettings;
  readonly permission: ReminderPermissionState;
  /** Ayar açık ve izin verilmiş: bildirimler gerçekten planlanıyor. */
  readonly isActive: boolean;
  /** Açmak izin gerektirebilir; sonuçta açık mı döner. */
  readonly setEnabled: (enabled: boolean) => Promise<boolean>;
  readonly setTime: (time: ReminderTime) => void;
  readonly markPermissionPrompted: () => void;
  readonly reset: () => Promise<void>;
}

export interface ReminderProviderProps {
  readonly settingsRepository: IReminderSettingsRepository;
  readonly scheduler: IReminderScheduler;
  readonly children: ReactNode;
}

const INITIAL_PERMISSION: ReminderPermissionState = { status: 'undetermined', canAskAgain: true };

const ReminderContext = createContext<ReminderContextValue | null>(null);
ReminderContext.displayName = 'ReminderContext';

function toNotification({ occurrence, triggerAt }: PlannedReminder): ReminderNotification {
  const { payment } = occurrence;
  return {
    id: occurrence.key,
    paymentId: payment.id,
    dueDate: occurrence.dueDate,
    triggerAt,
    title: `Yarın son gün: ${payment.name}`,
    body: `${formatMoney(payment.amount)} · ${PAYMENT_CATEGORY_LABELS[payment.category]}`,
  };
}

export function ReminderProvider({ settingsRepository, scheduler, children }: ReminderProviderProps): React.JSX.Element {
  const { payments, loadStatus, today } = usePaymentState();
  const { selectMonth } = usePaymentActions();
  const isMountedRef = useIsMountedRef();

  const {
    value: settings,
    isLoaded,
    update,
    reset,
  } = usePersistedState<ReminderSettings>(settingsRepository, DEFAULT_REMINDER_SETTINGS);
  const [permission, setPermission] = useState<ReminderPermissionState>(INITIAL_PERMISSION);

  const refreshPermission = useCallback(async (): Promise<ReminderPermissionState> => {
    const state = await scheduler.getPermission();
    if (isMountedRef.current) setPermission(state);
    return state;
  }, [scheduler, isMountedRef]);

  useEffect(() => {
    refreshPermission().catch(() => undefined);
  }, [refreshPermission]);

  // Kullanıcı izni telefon ayarlarından değiştirmiş olabilir.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refreshPermission().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [refreshPermission]);

  // Bildirime dokununca ödemenin ayına geç.
  useEffect(
    () =>
      scheduler.onReminderOpened(({ dueDate }) => {
        const month = getYearMonth(dueDate);
        if (month !== null) selectMonth(month);
      }),
    [scheduler, selectMonth],
  );

  const isActive = settings.enabled && permission.status === 'granted';

  // Ödemeler, ayarlar veya izin değiştikçe planlanan bildirimleri yenile.
  useEffect(() => {
    if (!isLoaded || loadStatus !== 'success') return;
    const reminders = isActive ? planReminders(payments, settings, new Date()).map(toNotification) : [];
    scheduler.replaceAll(reminders).catch(() => {
      // Planlama başarısızsa bir sonraki değişiklikte yeniden denenir.
    });
  }, [isLoaded, loadStatus, isActive, payments, settings, today, scheduler]);

  const updateSettings = useCallback(
    (changes: Partial<ReminderSettings>) => update((current) => ({ ...current, ...changes })),
    [update],
  );

  const setEnabled = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      if (!enabled) {
        updateSettings({ enabled: false });
        return false;
      }
      let state = permission;
      if (state.status !== 'granted' && state.canAskAgain) {
        state = await scheduler.requestPermission();
        if (isMountedRef.current) setPermission(state);
      }
      const granted = state.status === 'granted';
      updateSettings({ enabled: granted, permissionPrompted: true });
      return granted;
    },
    [permission, scheduler, updateSettings, isMountedRef],
  );

  const setTime = useCallback((time: ReminderTime) => updateSettings(time), [updateSettings]);
  const markPermissionPrompted = useCallback(() => updateSettings({ permissionPrompted: true }), [updateSettings]);

  const value = useMemo<ReminderContextValue>(
    () => ({ settings, permission, isActive, setEnabled, setTime, markPermissionPrompted, reset }),
    [settings, permission, isActive, setEnabled, setTime, markPermissionPrompted, reset],
  );

  return <ReminderContext.Provider value={value}>{children}</ReminderContext.Provider>;
}

export function useReminders(): ReminderContextValue {
  const value = useContext(ReminderContext);
  if (value === null) throw new Error('useReminders must be used within a ReminderProvider.');
  return value;
}
