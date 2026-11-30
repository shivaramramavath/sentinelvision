'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';

export interface ModelArtifactItem {
  name: string;
  version: string;
  status: 'pending' | 'active' | 'retired';
  ece?: number;
  createdAt?: string;
}

export function ModelCard({ model }: { model: ModelArtifactItem }) {
  const queryClient = useQueryClient();
  const activate = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/admin/models/${model.name}/${model.version}/activate`);
    },
    onSuccess: () => {
      toast.success(`Activated ${model.name}@${model.version}`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'models'] });
    },
    onError: () => {
      toast.error('Activation requires step-up authentication');
    },
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">
          {model.name}@{model.version}
        </CardTitle>
        <Badge variant={model.status === 'active' ? 'default' : 'secondary'}>{model.status}</Badge>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>ECE: {model.ece !== undefined ? model.ece.toFixed(4) : '—'}</span>
        {model.status === 'pending' && (
          <Button type="button" size="sm" onClick={() => activate.mutate()}>
            Activate
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
