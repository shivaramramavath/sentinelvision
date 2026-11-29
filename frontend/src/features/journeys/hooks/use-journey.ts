'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { journeysService } from '../services/journeys.service';

export function useJourney(caseId: string) {
  const queryClient = useQueryClient();

  useSocketEvent('journey.updated', (payload) => {
    const data = payload as { caseId?: string };
    if (!data.caseId || data.caseId === caseId) {
      void queryClient.invalidateQueries({ queryKey: ['journey', caseId] });
    }
  });

  return useQuery({
    queryKey: ['journey', caseId],
    queryFn: () => journeysService.getJourney(caseId),
    enabled: Boolean(caseId),
  });
}
