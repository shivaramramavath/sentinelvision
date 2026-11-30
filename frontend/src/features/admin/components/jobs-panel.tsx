'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';

interface JobStatus {
  name: string;
  cron: string;
  scheduleLabel: string;
  lastRunAt?: string;
  lastResult?: {
    ok: boolean;
    processed: number;
    errors: number;
    durationMs: number;
    note?: string;
  };
}

export function JobsPanel() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'jobs'],
    queryFn: async () => {
      const res = await apiClient.get<JobStatus[]>('/admin/jobs');
      return res.data;
    },
    staleTime: 15_000,
  });

  const runMutation = useMutation({
    mutationFn: async (name: string) => {
      await apiClient.post(`/admin/jobs/${name}/run`);
    },
    onSuccess: (_res, name) => {
      toast.success(`Triggered job "${name}"`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'jobs'] });
    },
    onError: (_err, name) => {
      toast.error(`Failed to trigger job "${name}"`);
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Scheduled Background Jobs</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-40 w-full rounded-md" />
        ) : !data || data.length === 0 ? (
          <p className="text-xs text-muted-foreground">No scheduled jobs registered.</p>
        ) : (
          <div className="divide-y divide-border rounded-md border border-border">
            {data.map((job) => (
              <div
                key={job.name}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-foreground">{job.name}</span>
                    <span className="text-muted-foreground">({job.scheduleLabel})</span>
                    {job.lastResult && (
                      <Badge variant={job.lastResult.ok ? 'secondary' : 'destructive'}>
                        {job.lastResult.ok ? 'OK' : `Errors: ${job.lastResult.errors}`}
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground">
                    {job.lastRunAt
                      ? `Last run: ${new Date(job.lastRunAt).toLocaleString()} · ${job.lastResult?.durationMs ?? 0} ms`
                      : 'Never run'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={runMutation.isPending}
                  onClick={() => runMutation.mutate(job.name)}
                >
                  <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Run now
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
