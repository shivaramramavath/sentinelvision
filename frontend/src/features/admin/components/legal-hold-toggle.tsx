'use client';

import { useMutation } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Switch } from '@/shared/components/ui/switch';

export function LegalHoldToggle({ caseId, initialHeld }: { caseId: string; initialHeld: boolean }) {
  const [held, setHeld] = useState(initialHeld);
  const mutation = useMutation({
    mutationFn: async (next: boolean) => {
      await apiClient.patch(`/cases/${caseId}/legal-hold`, { legalHold: next });
      return next;
    },
    onSuccess: (next) => {
      setHeld(next);
      toast.success(next ? 'Legal hold enabled' : 'Legal hold released');
    },
    onError: () => {
      toast.error('Step-up authentication required');
    },
  });

  return (
    <div className="flex items-center gap-2 text-xs">
      <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      <span>Legal hold</span>
      <Switch
        checked={held}
        disabled={mutation.isPending}
        onCheckedChange={(checked) => mutation.mutate(checked)}
      />
    </div>
  );
}
