'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { analyticsService } from '../services/analytics.service';

export function useOverview() {
  const queryClient = useQueryClient();

  useSocketEvent('candidate.created', () => {
    void queryClient.invalidateQueries({ queryKey: ['analytics', 'overview'] });
  });
  useSocketEvent('review.completed', () => {
    void queryClient.invalidateQueries({ queryKey: ['analytics', 'overview'] });
  });

  return useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => analyticsService.getOverview(),
    refetchInterval: 15_000,
  });
}

export function usePriorityCases() {
  return useQuery({
    queryKey: ['analytics', 'priority-cases'],
    queryFn: () => analyticsService.getPriorityCases(),
  });
}

export function useActionQueue() {
  const queryClient = useQueryClient();

  useSocketEvent('review.completed', () => {
    void queryClient.invalidateQueries({ queryKey: ['analytics', 'actions'] });
  });

  return useQuery({
    queryKey: ['analytics', 'actions'],
    queryFn: () => analyticsService.getActionQueue(),
  });
}
