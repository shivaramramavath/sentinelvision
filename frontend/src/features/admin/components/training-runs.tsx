'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Badge } from '@/shared/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';

interface TrainingRunRow {
  id: string;
  type: string;
  datasetVersion?: string;
  status: 'skipped' | 'pending_approval' | 'failed';
  reason?: string;
  mlflowRunId?: string;
  createdAt: string;
}

export function TrainingRuns() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'training', 'runs'],
    queryFn: async () => {
      const res = await apiClient.get<TrainingRunRow[]>('/admin/training/runs');
      return res.data;
    },
    staleTime: 30_000,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Scheduled Training Runs</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-28 w-full rounded-md" />
        ) : !data || data.length === 0 ? (
          <p className="text-xs text-muted-foreground">No training runs recorded yet.</p>
        ) : (
          <div className="divide-y divide-border rounded-md border border-border">
            {data.map((run) => (
              <div
                key={run.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-medium uppercase text-foreground">{run.type}</span>
                  {run.datasetVersion && (
                    <span className="ml-2 font-mono text-muted-foreground">
                      {run.datasetVersion}
                    </span>
                  )}
                  <p className="text-muted-foreground">{run.reason ?? run.status}</p>
                </div>
                <Badge variant={run.status === 'pending_approval' ? 'default' : 'secondary'}>
                  {run.status === 'pending_approval'
                    ? 'Pending approval'
                    : (run.reason ?? 'Skipped')}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
