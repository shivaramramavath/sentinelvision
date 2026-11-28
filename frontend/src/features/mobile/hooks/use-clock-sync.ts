'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/infrastructure/api/client/axios.client';

const SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export function useClockSync(cameraId: string | null, active: boolean) {
  const [lastOffsetMs, setLastOffsetMs] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const syncOnce = useCallback(async (targetCameraId: string) => {
    try {
      const t0 = Date.now();
      const syncRes = await apiClient.post<{ t1: number; t2: number }>('/time/sync', { t0 });
      const t3 = Date.now();
      const { t1, t2 } = syncRes.data;

      const theta = Math.round((t1 - t0 + (t2 - t3)) / 2);
      const rtt = Math.max(0, t3 - t0 - (t2 - t1));

      const camRes = await apiClient.post<{ clockOffsetMs: number }>(
        `/cameras/${encodeURIComponent(targetCameraId)}/clock-offset`,
        { theta, rtt },
      );
      setLastOffsetMs(camRes.data.clockOffsetMs);
      setLastSyncedAt(new Date().toISOString());
    } catch {
      // Best-effort background clock sync; retried on next 5-minute tick.
    }
  }, []);

  useEffect(() => {
    if (!active || !cameraId) return;
    void syncOnce(cameraId);
    const timer = window.setInterval(() => {
      void syncOnce(cameraId);
    }, SYNC_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [active, cameraId, syncOnce]);

  return { lastOffsetMs, lastSyncedAt };
}
