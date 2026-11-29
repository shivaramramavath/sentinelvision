'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { alertsService } from '../services/alerts.service';

export function useAlerts(params?: { unreadOnly?: boolean; limit?: number }) {
  const queryClient = useQueryClient();
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useSocketEvent('alert.new', (payload) => {
    const title = (payload as { title?: string }).title ?? 'New alert received';
    setLiveAnnouncement(title);
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
  });

  const query = useQuery({
    queryKey: ['alerts', 'list', params ?? {}],
    queryFn: () => alertsService.listAlerts(params),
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
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => alertsService.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}

export function useMarkAllAlertsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => alertsService.markAllRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}
