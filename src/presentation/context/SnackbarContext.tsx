import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Snackbar, type SnackbarMessage } from '../components/ui/Snackbar';

export interface SnackbarAction {
  readonly label: string;
  readonly onPress: () => void;
}

export interface SnackbarApi {
  readonly show: (text: string, action?: SnackbarAction) => void;
  readonly dismiss: () => void;
  /** Alttaki yüzen düğmenin üstünde kalmak için ek boşluk. */
  readonly setBottomOffset: (offset: number) => void;
}

const SnackbarContext = createContext<SnackbarApi | null>(null);
SnackbarContext.displayName = 'SnackbarContext';

const BASE_MARGIN = 16;

export function SnackbarProvider({ children }: { readonly children: ReactNode }): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<SnackbarMessage | null>(null);
  const [bottomOffset, setBottomOffset] = useState(0);
  const nextIdRef = useRef(0);

  const show = useCallback((text: string, action?: SnackbarAction) => {
    nextIdRef.current += 1;
    const id = nextIdRef.current;
    setMessage(action === undefined ? { id, text } : { id, text, actionLabel: action.label, onAction: action.onPress });
  }, []);

  const dismiss = useCallback(() => setMessage(null), []);

  const api = useMemo<SnackbarApi>(() => ({ show, dismiss, setBottomOffset }), [show, dismiss]);

  return (
    <SnackbarContext.Provider value={api}>
      <View style={styles.root}>
        {children}
        <Snackbar message={message} onDismiss={dismiss} bottomOffset={insets.bottom + BASE_MARGIN + bottomOffset} />
      </View>
    </SnackbarContext.Provider>
  );
}

export function useSnackbar(): SnackbarApi {
  const value = useContext(SnackbarContext);
  if (value === null) throw new Error('useSnackbar must be used within a SnackbarProvider.');
  return value;
}

/** Ekran görünürken bildirim çubuğunu verilen kadar yukarı taşır. */
export function useSnackbarOffset(offset: number): void {
  const { setBottomOffset } = useSnackbar();
  useEffect(() => {
    setBottomOffset(offset);
    return () => setBottomOffset(0);
  }, [offset, setBottomOffset]);
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
