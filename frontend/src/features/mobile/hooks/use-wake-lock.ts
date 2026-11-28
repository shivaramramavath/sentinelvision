'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
}

export function useWakeLock(active: boolean) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const backgroundedRef = useRef(false);
  const [backgroundWarning, setBackgroundWarning] = useState(false);

  const dismissBackgroundWarning = useCallback(() => {
    setBackgroundWarning(false);
  }, []);

  const acquire = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator) || !active) {
      return;
    }
    try {
      const wakeLockApi = (
        navigator as Navigator & {
          wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
        }
      ).wakeLock;
      if (!wakeLockApi) return;
      sentinelRef.current = await wakeLockApi.request('screen');
    } catch {
      // Wake lock can fail in low-power mode or unsupported browsers.
    }
  }, [active]);

  useEffect(() => {
    if (!active) {
      backgroundedRef.current = false;
      setBackgroundWarning(false);
      void sentinelRef.current?.release().catch(() => undefined);
      sentinelRef.current = null;
      return;
    }

    void acquire();

    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') {
        backgroundedRef.current = true;
      } else if (document.visibilityState === 'visible') {
        if (backgroundedRef.current) {
          backgroundedRef.current = false;
          setBackgroundWarning(true);
        }
        void acquire();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinelRef.current?.release().catch(() => undefined);
      sentinelRef.current = null;
    };
  }, [acquire, active]);

  return {
    backgroundWarning,
    dismissBackgroundWarning,
  };
}
