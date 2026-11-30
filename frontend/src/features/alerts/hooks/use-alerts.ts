'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { qk, useOptimisticAction } from '@/shared/hooks/use-optimistic-mutation';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { alertsService } from '../services/alerts.service';
import type { ListAlertsResult } from '../types/alert.types';

export function useAlerts(params?: { unreadOnly?: boolean; limit?: number }) {
  const queryClient = useQueryClient();
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useSocketEvent('alert.new', (payload) => {
    const title = (payload as { title?: string }).title ?? 'New alert received';
    setLiveAnnouncement(title);
    void queryClient.invalidateQueries({ queryKey: qk.alerts.all });
  });

  const query = useQuery({
    queryKey: qk.alerts.list(params ?? {}),
    queryFn: () => alertsService.listAlerts(params),
    staleTime: 15_000,
  });

  return { ...query, liveAnnouncement };
}

export function useUnreadCount() {
  const { data, liveAnnouncement } = useAlerts({ limit: 5 });
  return {
    unreadCount: data?.unreadCount ?? 0,
    recent: data?.items ?? [],
    liveAnnouncement,
  };
}

export function useMarkAlertRead() {
  return useOptimisticAction<string, ListAlertsResult>({
    mutationFn: (id: string) => alertsService.markRead(id),
    optimistic: {
      key: qk.alerts.all,
      apply: (old, id) => ({
        ...old,
        unreadCount: Math.max(
          0,
          old.unreadCount - (old.items.some((item) => item.id === id && !item.readAt) ? 1 : 0),
        ),
        items: old.items.map((item) =>
          item.id === id && !item.readAt ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      }),
    },
    errorMessage: 'Failed to mark alert as read',
  });
}

export function useMarkAllAlertsRead() {
  return useOptimisticAction<void, ListAlertsResult>({
    mutationFn: () => alertsService.markAllRead(),
    optimistic: {
      key: qk.alerts.all,
      apply: (old) => {
        const now = new Date().toISOString();
        return {
          ...old,
          unreadCount: 0,
          items: old.items.map((item) => (item.readAt ? item : { ...item, readAt: now })),
        };
      },
    },
    errorMessage: 'Failed to mark all alerts as read',
  });
}
