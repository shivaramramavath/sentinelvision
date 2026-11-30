'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Switch } from '@/shared/components/ui/switch';

export interface AllowedCaseRow {
  id: string;
  caseNumber: string;
  personName: string;
  allowTraining: boolean;
  trainingConsentRef?: string;
}

export function TrainingPermissionToggle({ cases }: { cases: AllowedCaseRow[] }) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (vars: { caseId: string; allowTraining: boolean }) => {
      await apiClient.patch(`/cases/${vars.caseId}/allow-training`, {
        allowTraining: vars.allowTraining,
      });
    },
    onSuccess: () => {
      toast.success('Training permission updated');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'learning', 'summary'] });
    },
    onError: () => {
      toast.error('Failed to update training permission (step-up required)');
    },
  });

  if (cases.length === 0) {
    return <p className="text-xs text-muted-foreground">No cases available for training review.</p>;
  }

  return (
    <div className="divide-y divide-border rounded-md border border-border">
      {cases.map((c) => (
        <div key={c.id} className="flex items-center justify-between gap-4 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-foreground">
              {c.caseNumber} · {c.personName}
            </p>
            <p className="text-xs text-muted-foreground">
              Consent ref: {c.trainingConsentRef ?? 'None'}
            </p>
          </div>
          <Switch
            aria-label={`Allow training for ${c.caseNumber}`}
            checked={c.allowTraining}
            disabled={mutation.isPending}
            onCheckedChange={(checked) => mutation.mutate({ caseId: c.id, allowTraining: checked })}
          />
        </div>
      ))}
    </div>
  );
}
