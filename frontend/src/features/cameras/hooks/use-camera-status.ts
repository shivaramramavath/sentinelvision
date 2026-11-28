'use client';

import { useEffect, useState } from 'react';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';

export type CameraStatusValue = 'registered' | 'online' | 'offline' | 'disabled';

export function formatRelativeLastSeen(isoDate?: string, nowMs: number = Date.now()): string {
  if (!isoDate) return 'Never seen';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'Last seen just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Last seen ${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Last seen ${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `Last seen ${days}d ago`;
}

export function useCameraStatus(
  cameraId: string,
  initialStatus: CameraStatusValue,
  initialLastSeenAt?: string,
) {
  const [status, setStatus] = useState<CameraStatusValue>(initialStatus);
  const [lastSeenAt, setLastSeenAt] = useState<string | undefined>(initialLastSeenAt);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setStatus(initialStatus);
  }, [initialStatus]);

  useEffect(() => {
    if (initialLastSeenAt) {
      setLastSeenAt(initialLastSeenAt);
    }
  }, [initialLastSeenAt]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useSocketEvent('camera.status', (payload) => {
    const data = payload as {
      cameraId?: string;
      to?: CameraStatusValue;
      at?: string;
    };
    if (data.cameraId !== cameraId) return;
    if (data.to) setStatus(data.to);
    if (data.at) setLastSeenAt(data.at);
    setNowMs(Date.now());
  });

  return {
    status,
    lastSeenAt,
    lastSeenLabel: formatRelativeLastSeen(lastSeenAt, nowMs),
  };
}
