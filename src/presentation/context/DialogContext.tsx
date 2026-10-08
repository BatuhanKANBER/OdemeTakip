import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { DialogCard, type DialogContent } from '../components/ui/DialogCard';
import { useBackHandler, useOverlayTransition } from '../hooks/useOverlay';
import { getErrorMessage } from '../utils/errors';

export type DialogTone = 'info' | 'warning' | 'danger';

export interface AlertOptions {
  readonly title: string;
  readonly message?: string;
  readonly tone?: DialogTone;
  readonly buttonLabel?: string;
}

export interface ConfirmOptions {
  readonly title: string;
  readonly message?: string;
  /** `danger` onay düğmesini kırmızı yapar; geri alınamaz işlemler için. */
  readonly tone?: DialogTone;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
}

export interface DialogApi {
  /** Kullanıcı onaylarsa `true`; vazgeçer, geri tuşuna basar ya da dışarı dokunursa `false`. */
  readonly confirm: (options: ConfirmOptions) => Promise<boolean>;
  readonly alert: (options: AlertOptions) => Promise<void>;
  /** Domain/data hatasını kullanıcı dostu mesajla gösterir. */
  readonly showError: (title: string, error: unknown) => Promise<void>;
}

interface DialogRequest {
  readonly id: number;
  readonly content: DialogContent;
  readonly resolve: (confirmed: boolean) => void;
}

const DialogContext = createContext<DialogApi | null>(null);
DialogContext.displayName = 'DialogContext';

export interface DialogProviderProps {
  readonly children: ReactNode;
}

/**
 * Sistem `Alert` yerine temaya uyan diyaloglar. Tüm katmanların üstünde, aynı pencerede çizilir;
 * aynı anda gelen istekler sıraya alınır.
 */
export function DialogProvider({ children }: DialogProviderProps): React.JSX.Element {
  const [queue, setQueue] = useState<ReadonlyArray<DialogRequest>>([]);
  const [active, setActive] = useState<DialogRequest | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const nextIdRef = useRef(0);
  const { progress, isRendered } = useOverlayTransition(isVisible);

  // Ekrandaki diyalog kapanış animasyonunu bitirince sıradakini aç.
  useEffect(() => {
    if (active !== null || queue.length === 0) return;
    const [next, ...rest] = queue;
    if (next === undefined) return;
    setQueue(rest);
    setActive(next);
    setIsVisible(true);
  }, [active, queue]);

  useEffect(() => {
    if (!isVisible && !isRendered && active !== null) setActive(null);
  }, [isVisible, isRendered, active]);

  const respond = useCallback(
    (confirmed: boolean) => {
      if (active === null || !isVisible) return;
      active.resolve(confirmed);
      setIsVisible(false);
    },
    [active, isVisible],
  );

  const dismiss = useCallback(() => respond(false), [respond]);

  useBackHandler(isVisible, dismiss);

  const enqueue = useCallback(
    (content: DialogContent) =>
      new Promise<boolean>((resolve) => {
        nextIdRef.current += 1;
        const request: DialogRequest = { id: nextIdRef.current, content, resolve };
        setQueue((current) => [...current, request]);
      }),
    [],
  );

  const confirm = useCallback(
    ({ title, message, tone = 'info', confirmLabel, cancelLabel = 'Vazgeç' }: ConfirmOptions) =>
      enqueue({ title, message, tone, confirmLabel, cancelLabel }),
    [enqueue],
  );

  const alert = useCallback(
    async ({ title, message, tone = 'info', buttonLabel = 'Tamam' }: AlertOptions) => {
      await enqueue({ title, message, tone, confirmLabel: buttonLabel, cancelLabel: null });
    },
    [enqueue],
  );

  const showError = useCallback(
    (title: string, error: unknown) => alert({ title, message: getErrorMessage(error), tone: 'danger' }),
    [alert],
  );

  const api = useMemo<DialogApi>(() => ({ confirm, alert, showError }), [confirm, alert, showError]);

  return (
    <DialogContext.Provider value={api}>
      <View style={styles.root}>
        {children}
        {active !== null && isRendered ? (
          <DialogCard
            key={active.id}
            content={active.content}
            progress={progress}
            isInteractive={isVisible}
            onConfirm={() => respond(true)}
            onCancel={dismiss}
          />
        ) : null}
      </View>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const value = useContext(DialogContext);
  if (value === null) throw new Error('useDialog must be used within a DialogProvider.');
  return value;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
