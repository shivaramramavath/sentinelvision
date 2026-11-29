'use client';

import { useQuery } from '@tanstack/react-query';
import { candidatesService } from '../services/candidates.service';
import type { ListCandidatesParams } from '../types/candidate.types';

export function useCandidates(params?: ListCandidatesParams) {
  return useQuery({
    queryKey: ['candidates', 'list', params ?? {}],
    queryFn: () => candidatesService.listCandidates(params),
  });
}

export function useCandidate(id: string) {
  return useQuery({
    queryKey: ['candidates', id],
    queryFn: () => candidatesService.getCandidate(id),
    enabled: Boolean(id),
  });
}

export function useEvidenceSignedUrl(evidenceId?: string) {
  return useQuery({
    queryKey: ['evidence', 'signed-url', evidenceId],
    queryFn: () => candidatesService.getEvidenceSignedUrl(evidenceId!),
    enabled: Boolean(evidenceId),
    staleTime: 240_000,
  });
}
