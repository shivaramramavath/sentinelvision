'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { verificationService } from '../services/verification.service';

export function useVerificationStatus() {
  return useQuery({
    queryKey: ['verification', 'status'],
    queryFn: () => verificationService.getStatus(),
  });
}

export function useToggleCaseAutoVerify(caseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) => verificationService.toggleCaseAutoVerify(caseId, enabled),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['cases', caseId] });
      void queryClient.invalidateQueries({ queryKey: ['verification', 'status'] });
    },
  });
}
