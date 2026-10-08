import { useEffect, useRef, type RefObject } from 'react';

/** Bileşen bağlıyken `true`; asenkron işlerin bitiminde durum güncellemesini korur. */
export function useIsMountedRef(): Readonly<RefObject<boolean>> {
  const ref = useRef(false);
  useEffect(() => {
    ref.current = true;
    return () => {
      ref.current = false;
    };
  }, []);
  return ref;
}
