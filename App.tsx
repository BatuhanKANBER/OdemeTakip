import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PaymentRepositoryImpl } from './src/data/repositories/PaymentRepositoryImpl';
import { AppearanceRepositoryImpl } from './src/data/repositories/AppearanceRepositoryImpl';
import { SalaryRepositoryImpl } from './src/data/repositories/SalaryRepositoryImpl';
import { DialogProvider } from './src/presentation/context/DialogContext';
import { PaymentProvider } from './src/presentation/context/PaymentContext';
import { SalaryProvider } from './src/presentation/context/SalaryContext';
import { SnackbarProvider } from './src/presentation/context/SnackbarContext';
import { HomeScreen } from './src/presentation/screens/HomeScreen';
import { ThemeProvider } from './src/presentation/theme/ThemeContext';

const paymentRepository = new PaymentRepositoryImpl();
const salaryRepository = new SalaryRepositoryImpl();
const appearanceRepository = new AppearanceRepositoryImpl();

export default function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <ThemeProvider repository={appearanceRepository}>
        <DialogProvider>
          <SnackbarProvider>
            <PaymentProvider repository={paymentRepository}>
              <SalaryProvider repository={salaryRepository}>
                <HomeScreen />
              </SalaryProvider>
            </PaymentProvider>
          </SnackbarProvider>
        </DialogProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
