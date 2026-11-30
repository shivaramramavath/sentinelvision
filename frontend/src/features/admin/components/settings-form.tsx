'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Switch } from '@/shared/components/ui/switch';

interface SettingsBundle {
  retention: {
    candidatesDays: number;
    evidenceDays: number;
    notificationsDays: number;
    closedCaseAssetsDays: number;
  };
  verification: {
    autoVerifyEnabled: boolean;
    spotCheckRate: number;
    segmentGapHours: number;
    dwellMergeSec: number;
    overridePauseLimit: number;
  };
  siteTimezone: string;
  defaultAllowTraining: boolean;
}

export function SettingsForm() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: async () => {
      const res = await apiClient.get<SettingsBundle>('/admin/settings');
      return res.data;
    },
    staleTime: 30_000,
  });

  const update = useMutation({
    mutationFn: async (vars: { key: string; value: unknown }) => {
      await apiClient.patch('/admin/settings', vars);
    },
    onSuccess: () => {
      toast.success('Setting updated');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: () => {
      toast.error('Step-up authentication required');
    },
  });

  if (!data) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Verification & Readiness</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span>Global auto-verification</span>
            <Switch
              checked={data.verification.autoVerifyEnabled}
              onCheckedChange={(checked) =>
                update.mutate({
                  key: 'verification',
                  value: { ...data.verification, autoVerifyEnabled: checked },
                })
              }
            />
          </div>
          <p className="text-muted-foreground">
            Spot-check rate: {(data.verification.spotCheckRate * 100).toFixed(0)}% · Segment gap:{' '}
            {data.verification.segmentGapHours}h · Dwell merge: {data.verification.dwellMergeSec}s
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Site & Learning Defaults</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span>Default allowTraining for new cases</span>
            <Switch
              checked={data.defaultAllowTraining}
              onCheckedChange={(checked) =>
                update.mutate({ key: 'defaultAllowTraining', value: checked })
              }
            />
          </div>
          <p className="text-muted-foreground">
            Site time zone: {data.siteTimezone} · Evidence retention: {data.retention.evidenceDays}d
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
