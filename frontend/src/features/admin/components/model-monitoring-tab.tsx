'use client';

import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';

const DriftChart = dynamic(() => import('./drift-chart').then((m) => m.DriftChart), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full rounded-lg" />,
});

const PrecisionChart = dynamic(() => import('./precision-chart').then((m) => m.PrecisionChart), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full rounded-lg" />,
});

const VolumeChart = dynamic(() => import('./volume-chart').then((m) => m.VolumeChart), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full rounded-lg" />,
});

interface MonitoringResponse {
  daily: Array<{
    date: string;
    modelVersion: string;
    cameraId?: string;
    candidates: number;
    reviewerPrecision: number | null;
    psi?: number;
    ks?: number;
  }>;
  alerts: Array<{
    cameraId?: string;
    modelVersion: string;
    date: string;
    psi: number;
  }>;
  pendingTasks: Array<{ id: string; reason: string; status: string }>;
  biasNote: string;
}

export function ModelMonitoringTab() {
  const [cameraId, setCameraId] = useState<string>('');
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'models', 'metrics', cameraId],
    queryFn: async () => {
      const res = await apiClient.get<MonitoringResponse>('/admin/models/metrics', {
        params: cameraId ? { cameraId } : undefined,
      });
      return res.data;
    },
    staleTime: 30_000,
  });

  const cameras = Array.from(
    new Set((data?.daily ?? []).map((d) => d.cameraId).filter(Boolean) as string[]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">Monitoring & Drift</h2>
        <select
          aria-label="Filter by camera"
          value={cameraId}
          onChange={(e) => setCameraId(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground"
        >
          <option value="">All cameras</option>
          {cameras.map((cam) => (
            <option key={cam} value={cam}>
              {cam}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-[280px] rounded-lg" />
          <Skeleton className="h-[280px] rounded-lg" />
          <Skeleton className="h-[280px] rounded-lg" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Score Drift (PSI / KS)</CardTitle>
            </CardHeader>
            <CardContent>
              <DriftChart data={data?.daily ?? []} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Reviewer Precision</CardTitle>
            </CardHeader>
            <CardContent>
              <PrecisionChart data={data?.daily ?? []} biasNote={data?.biasNote} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Candidate Volume</CardTitle>
            </CardHeader>
            <CardContent>
              <VolumeChart data={data?.daily ?? []} />
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Active Drift Alerts</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data?.alerts.length ? (
              <ul className="space-y-1">
                {data.alerts.map((a, idx) => (
                  <li key={idx}>
                    {a.date} · {a.modelVersion} ({a.cameraId ?? 'global'}): PSI {a.psi}
                  </li>
                ))}
              </ul>
            ) : (
              'No drift alerts.'
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Pending Recalibration Tasks</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data?.pendingTasks.length ? (
              <ul className="space-y-1">
                {data.pendingTasks.map((t) => (
                  <li key={t.id}>
                    {t.reason} — <span className="font-medium">{t.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              'No pending retraining approvals.'
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
