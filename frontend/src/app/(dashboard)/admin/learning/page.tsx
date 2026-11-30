'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { DatasetTable, type DatasetRow } from '@/features/admin/components/dataset-table';
import { LabelCounts } from '@/features/admin/components/label-counts';
import {
  TrainingPermissionToggle,
  type AllowedCaseRow,
} from '@/features/admin/components/training-permission-toggle';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';

interface LearningSummary {
  labelCountsBySource: Record<string, number>;
  allowedCases: AllowedCaseRow[];
  datasets: DatasetRow[];
}

export default function AdminLearningPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'learning', 'summary'],
    queryFn: async () => {
      const res = await apiClient.get<LearningSummary>('/admin/learning/summary');
      return res.data;
    },
    staleTime: 30_000,
  });

  const buildMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post('/admin/learning/datasets', { minPairs: 10 });
    },
    onSuccess: () => {
      toast.success('Dataset build started');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'learning', 'summary'] });
    },
    onError: () => {
      toast.error('Dataset build failed (step-up or min pairs required)');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Data & Datasets"
        description="Gold-label policy, per-case training permissions, and versioned privacy-safe datasets."
        actions={
          <Button
            type="button"
            disabled={buildMutation.isPending}
            onClick={() => buildMutation.mutate()}
          >
            Build dataset
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      ) : (
        <div className="space-y-6">
          <LabelCounts counts={data?.labelCountsBySource ?? {}} />
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Case Training Permissions</CardTitle>
            </CardHeader>
            <CardContent>
              <TrainingPermissionToggle cases={data?.allowedCases ?? []} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Versioned Datasets</CardTitle>
            </CardHeader>
            <CardContent>
              <DatasetTable datasets={data?.datasets ?? []} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
