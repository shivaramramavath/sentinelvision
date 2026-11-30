'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Button } from '@/shared/components/ui/button';

export function PromoteDialog({
  name,
  version,
  disabled,
}: {
  name: string;
  version: string;
  disabled?: boolean;
}) {
  const queryClient = useQueryClient();

  const promoteMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/admin/models/${name}/${version}/promote`);
    },
    onSuccess: () => {
      toast.success(`Promoted ${name}@${version}`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'models', 'shadow'] });
    },
    onError: () => {
      toast.error('Promotion blocked: shadow gates or step-up required');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/admin/models/${name}/${version}/reject`, {
        reason: 'Rejected from Shadow tab',
      });
    },
    onSuccess: () => {
      toast.success(`Rejected ${name}@${version}`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'models', 'shadow'] });
    },
    onError: () => {
      toast.error('Failed to reject candidate');
    },
  });

  return (
    <div className="space-y-3 rounded-md border border-border p-3 text-xs">
      {name === 'reid' && (
        <p className="text-muted-foreground">
          Promoting a Re-ID model triggers a blue/green re-index of stored reference, trail, and
          hard-negative vectors before swapping the active vector index. Step-up authentication is
          required.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          disabled={disabled || promoteMutation.isPending}
          onClick={() => promoteMutation.mutate()}
        >
          Promote {version}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={rejectMutation.isPending}
          onClick={() => rejectMutation.mutate()}
        >
          Reject
        </Button>
      </div>
    </div>
  );
}
