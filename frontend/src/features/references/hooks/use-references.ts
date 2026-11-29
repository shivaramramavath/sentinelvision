'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { REALTIME_EVENTS } from '@/infrastructure/websocket/socket.events';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { referencesService } from '../services/references.service';

export function useReferences(caseId: string) {
  const queryClient = useQueryClient();

  useSocketEvent(REALTIME_EVENTS.ReferenceUpdated, (payload) => {
    const eventCaseId = typeof payload?.caseId === 'string' ? payload.caseId : undefined;
    if (!eventCaseId || eventCaseId === caseId) {
      void queryClient.invalidateQueries({ queryKey: ['references', caseId] });
      void queryClient.invalidateQueries({ queryKey: ['cases', caseId] });
    }
  });

  return useQuery({
    queryKey: ['references', caseId],
    queryFn: () => referencesService.listReferences(caseId),
    enabled: Boolean(caseId),
    refetchInterval: 240_000, // Refresh 300s signed URLs before expiry
  });
}

export function useCheckReference(caseId: string) {
  return useMutation({
    mutationFn: (file: File) => referencesService.checkPhoto(caseId, file),
  });
}

export function useUploadReference(caseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ files, onProgress }: { files: File[]; onProgress?: (pct: number) => void }) =>
      referencesService.uploadReferences(caseId, files, onProgress),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['references', caseId] });
      await queryClient.invalidateQueries({ queryKey: ['cases', caseId] });
    },
  });
}

export function useDeleteReference(caseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (refId: string) => referencesService.deleteReference(caseId, refId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['references', caseId] });
      await queryClient.invalidateQueries({ queryKey: ['cases', caseId] });
    },
  });
}

export function useRetryReference(caseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (refId: string) => referencesService.retryEnrollment(caseId, refId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['references', caseId] });
      await queryClient.invalidateQueries({ queryKey: ['cases', caseId] });
    },
  });
}
