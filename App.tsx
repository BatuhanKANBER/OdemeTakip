import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PaymentRepositoryImpl } from './src/data/repositories/PaymentRepositoryImpl';
import { ExpoReminderScheduler } from './src/data/notifications/ExpoReminderScheduler';
import { AppearanceRepositoryImpl } from './src/data/repositories/AppearanceRepositoryImpl';
import { ReminderSettingsRepositoryImpl } from './src/data/repositories/ReminderSettingsRepositoryImpl';
import { SalaryRepositoryImpl } from './src/data/repositories/SalaryRepositoryImpl';
import { ErrorBoundary } from './src/presentation/components/ErrorBoundary';
import { DialogProvider } from './src/presentation/context/DialogContext';
import { PaymentProvider } from './src/presentation/context/PaymentContext';
import { ReminderProvider } from './src/presentation/context/ReminderContext';
import { SalaryProvider } from './src/presentation/context/SalaryContext';
import { SnackbarProvider } from './src/presentation/context/SnackbarContext';
import { HomeScreen } from './src/presentation/screens/HomeScreen';
import { ThemeProvider } from './src/presentation/theme/ThemeContext';

const paymentRepository = new PaymentRepositoryImpl();
const salaryRepository = new SalaryRepositoryImpl();
const appearanceRepository = new AppearanceRepositoryImpl();
const reminderSettingsRepository = new ReminderSettingsRepositoryImpl();
const reminderScheduler = new ExpoReminderScheduler();

export default function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <ThemeProvider repository={appearanceRepository}>
        <ErrorBoundary>
          <DialogProvider>
            <SnackbarProvider>
              <PaymentProvider repository={paymentRepository}>
                <SalaryProvider repository={salaryRepository}>
                  <ReminderProvider settingsRepository={reminderSettingsRepository} scheduler={reminderScheduler}>
                    <HomeScreen />
                  </ReminderProvider>
                </SalaryProvider>
              </PaymentProvider>
            </SnackbarProvider>
          </DialogProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
