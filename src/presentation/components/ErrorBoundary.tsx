import React, { type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { EmptyState } from './ui/EmptyState';

interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

/** Beklenmeyen bir arayüz hatasında beyaz ekran yerine yeniden deneme sunar. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    if (__DEV__) console.error('Yakalanmamış arayüz hatası', error, info.componentStack);
  }

  private readonly retry = (): void => {
    this.setState({ hasError: false });
  };

  override render(): ReactNode {
    return this.state.hasError ? <ErrorFallback onRetry={this.retry} /> : this.props.children;
  }
}

function ErrorFallback({ onRetry }: { readonly onRetry: () => void }): React.JSX.Element {
  const styles = useThemedStyles(createStyles);
  return (
    <SafeAreaView style={styles.root}>
      <EmptyState
        icon="warning-outline"
        title="Bir şeyler ters gitti"
        message="Verilerin güvende."
        action={{ label: 'Tekrar dene', icon: 'refresh', onPress: onRetry }}
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: 'center',
      backgroundColor: theme.colors.background,
    },
  });
