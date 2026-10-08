import { useCallback, useEffect, useRef, useState } from 'react';

export interface PersistedStore<T> {
  get(): Promise<T | null>;
  set(value: T): Promise<void>;
  clear(): Promise<void>;
}

export interface PersistedState<T> {
  readonly value: T;
  readonly isLoaded: boolean;
  readonly update: (updater: (current: T) => T) => void;
  /** Kaydı siler ve varsayılana döner. */
  readonly reset: () => Promise<void>;
}

/**
 * Depodan yüklenen, kullanıcı değiştirdikçe kaydedilen durum.
 * İlk yükleme ve sıfırlama kaydı tetiklemez.
 */
export function usePersistedState<T>(store: PersistedStore<T>, defaults: T): PersistedState<T> {
  const [value, setValue] = useState<T>(defaults);
  const [isLoaded, setIsLoaded] = useState(false);
  const shouldPersistRef = useRef(false);

  useEffect(() => {
    let isActive = true;
    store
      .get()
      .catch(() => null)
      .then((stored) => {
        if (!isActive) return;
        if (stored !== null) setValue(stored);
        setIsLoaded(true);
      });
    return () => {
      isActive = false;
    };
  }, [store]);

  useEffect(() => {
    if (!shouldPersistRef.current) return;
    store.set(value).catch(() => {
      // Kaydedilemezse değer oturum boyunca geçerli kalır.
    });
  }, [store, value]);

  const update = useCallback((updater: (current: T) => T) => {
    shouldPersistRef.current = true;
    setValue(updater);
  }, []);

  const reset = useCallback(async () => {
    shouldPersistRef.current = false;
    setValue(defaults);
    await store.clear();
  }, [store, defaults]);

  return { value, isLoaded, update, reset };
}
