'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';

interface DataRequestRow {
  id: string;
  type: 'access' | 'erasure';
  subjectRef: string;
  status: 'open' | 'in_progress' | 'done' | 'rejected';
  createdAt: string;
}

export function DataRequestTable() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin', 'data-requests'],
    queryFn: async () => {
      const res = await apiClient.get<DataRequestRow[]>('/admin/data-requests');
      return res.data;
    },
    staleTime: 20_000,
  });

  const completeMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/admin/data-requests/${id}`, { status: 'done' });
    },
    onSuccess: () => {
      toast.success('Data request completed');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'data-requests'] });
    },
    onError: () => {
      toast.error('Blocked by legal hold or step-up required');
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Data-Subject Requests (Access & Erasure)</CardTitle>
      </CardHeader>
      <CardContent>
        {!data || data.length === 0 ? (
          <p className="text-xs text-muted-foreground">No data-subject requests recorded.</p>
        ) : (
          <div className="divide-y divide-border rounded-md border border-border">
            {data.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-medium uppercase">{r.type}</span> ·{' '}
                  <span className="font-mono">{r.subjectRef}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{r.status}</Badge>
                  {r.status !== 'done' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => completeMutation.mutate(r.id)}
                    >
                      Complete
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
