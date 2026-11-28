'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { casesService } from '../services/cases.service';
import type {
  CaseStatus,
  CreateCaseInput,
  ListCasesParams,
  UpdateCaseInput,
} from '../types/case.types';

export function useCases(params?: ListCasesParams) {
  const queryClient = useQueryClient();

  useSocketEvent('case.updated', () => {
    void queryClient.invalidateQueries({ queryKey: ['cases'] });
  });

  return useQuery({
    queryKey: ['cases', 'list', params ?? {}],
    queryFn: () => casesService.listCases(params),
  });
}

export function useCase(caseId: string) {
  const queryClient = useQueryClient();

  useSocketEvent('case.updated', (payload) => {
    const data = payload as { caseId?: string };
    if (data.caseId === caseId) {
      void queryClient.invalidateQueries({ queryKey: ['cases', caseId] });
    }
  });

  return useQuery({
    queryKey: ['cases', caseId],
    queryFn: () => casesService.getCase(caseId),
    enabled: Boolean(caseId),
    retry: false,
  });
}

export function useCaseMutations() {
  const queryClient = useQueryClient();

  const invalidate = async (id?: string) => {
    await queryClient.invalidateQueries({ queryKey: ['cases'] });
    if (id) {
      await queryClient.invalidateQueries({ queryKey: ['cases', id] });
    }
  };

  const createCase = useMutation({
    mutationFn: (input: CreateCaseInput) => casesService.createCase(input),
    onSuccess: () => invalidate(),
  });

  const updateCase = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateCaseInput }) =>
      casesService.updateCase(id, patch),
    onSuccess: (_d, v) => invalidate(v.id),
  });

  const activateCase = useMutation({
    mutationFn: (id: string) => casesService.activateCase(id),
    onSuccess: (_d, id) => invalidate(id),
  });

  const changeStatus = useMutation({
    mutationFn: ({ id, to, reason }: { id: string; to: CaseStatus; reason: string }) =>
      casesService.changeStatus(id, to, reason),
    onSuccess: (_d, v) => invalidate(v.id),
  });

  const closeCase = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      casesService.closeCase(id, reason),
    onSuccess: (_d, v) => invalidate(v.id),
  });

  const reopenCase = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      casesService.reopenCase(id, reason),
    onSuccess: (_d, v) => invalidate(v.id),
  });

  const deleteCase = useMutation({
    mutationFn: (id: string) => casesService.deleteCase(id),
    onSuccess: (_d, id) => invalidate(id),
  });

  return {
    createCase,
    updateCase,
    activateCase,
    changeStatus,
    closeCase,
    reopenCase,
    deleteCase,
  };
}
