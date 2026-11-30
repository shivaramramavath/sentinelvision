'use client';

import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { PromoteDialog } from './promote-dialog';
import { PromotionGates } from './promotion-gates';
import type { ShadowPoint } from './shadow-chart';

const ShadowChart = dynamic(() => import('./shadow-chart').then((m) => m.ShadowChart), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full rounded-lg" />,
});

interface ShadowReportRow extends ShadowPoint {
  id: string;
  candidateVersion: string;
}

export function ShadowTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'models', 'shadow'],
    queryFn: async () => {
      const res = await apiClient.get<ShadowReportRow[]>('/admin/models/shadow');
      return res.data;
    },
    staleTime: 30_000,
  });

  const reports = data ?? [];
  const latestVersion = reports[0]?.candidateVersion ?? 'reid@next';
  const avgAgreement =
    reports.length > 0 ? reports.reduce((acc, r) => acc + r.agreementRate, 0) / reports.length : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Shadow Mode & Promotion</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-[240px] w-full rounded-lg" />
        ) : (
          <ShadowChart data={reports} />
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <PromotionGates shadowDays={reports.length} agreementRate={avgAgreement} />
          <PromoteDialog
            name="reid"
            version={latestVersion}
            disabled={reports.length < 3 || avgAgreement < 0.9}
          />
        </div>
      </CardContent>
    </Card>
  );
}
