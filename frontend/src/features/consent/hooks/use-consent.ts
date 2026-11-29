'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { consentService } from '../services/consent.service';
import type { CreateConsentInput } from '../types/consent.types';

export function useCameraConsent(cameraId: string) {
  return useQuery({
    queryKey: ['consent', cameraId],
    queryFn: () => consentService.getConsent(cameraId),
    enabled: Boolean(cameraId),
  });
}

export function useConsentMutations(cameraId: string) {
  const queryClient = useQueryClient();

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['consent', cameraId] });
    await queryClient.invalidateQueries({ queryKey: ['cameras'] });
  };

  const upsertConsent = useMutation({
    mutationFn: (input: CreateConsentInput) => consentService.upsertConsent(cameraId, input),
    onSuccess: invalidate,
  });

  const revokeConsent = useMutation({
    mutationFn: (reason?: string) => consentService.revokeConsent(cameraId, reason),
    onSuccess: invalidate,
  });

  return { upsertConsent, revokeConsent };
}
