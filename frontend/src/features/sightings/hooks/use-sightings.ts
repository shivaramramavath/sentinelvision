'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { sightingsService } from '../services/sightings.service';

export function useSightings(caseId: string) {
  const queryClient = useQueryClient();

  useSocketEvent('sighting.changed', (payload) => {
    const data = payload as { caseId?: string };
    if (!data.caseId || data.caseId === caseId) {
      void queryClient.invalidateQueries({ queryKey: ['sightings', caseId] });
    }
  });

  return useQuery({
    queryKey: ['sightings', caseId],
    queryFn: () => sightingsService.listSightings(caseId),
    enabled: Boolean(caseId),
  });
}

export function useSighting(id: string) {
  return useQuery({
    queryKey: ['sighting', id],
    queryFn: () => sightingsService.getSighting(id),
    enabled: Boolean(id),
  });
}

export function useSightingImageUrl(sightingId: string, imageId?: string) {
  return useQuery({
    queryKey: ['sighting-image', sightingId, imageId],
    queryFn: () => sightingsService.getImageSignedUrl(sightingId, imageId!),
    enabled: Boolean(sightingId && imageId),
    staleTime: 240_000,
  });
}
