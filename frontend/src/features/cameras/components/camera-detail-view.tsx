'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { ApiError } from '@/infrastructure/api/errors/api-error';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { streamService } from '../services/stream.service';
import { ClockCard } from './clock-card';
import { ConsentCard } from './consent-card';
import { StatusDot } from './status-dot';

const LazyLivePreview = dynamic(() => import('./live-preview').then((m) => m.LivePreview), {
  ssr: false,
  loading: () => <Skeleton className="aspect-video w-full rounded-lg" />,
});

export function CameraDetailView({ cameraId }: { cameraId: string }) {
  const {
    data: camera,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['cameras', cameraId],
    queryFn: () => streamService.getCamera(cameraId),
    retry: false,
  });

  if (error instanceof ApiError && error.status === 404) {
    notFound();
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="aspect-video w-full rounded-lg" />
      </div>
    );
  }

  if (error || !camera) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {error instanceof Error ? error.message : 'Unable to load camera.'}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/cameras" aria-label="Back to cameras">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{camera.name}</h1>
            <p className="text-xs text-muted-foreground">
              {camera.type.toUpperCase()} • {camera.lat.toFixed(5)}, {camera.lng.toFixed(5)}
            </p>
          </div>
        </div>
        <Badge variant="outline">
          <StatusDot
            cameraId={camera.id}
            initialStatus={camera.status}
            lastHeartbeatAt={camera.lastHeartbeatAt}
          />
        </Badge>
      </div>

      <ConsentCard cameraId={camera.id} />

      <LazyLivePreview cameraId={camera.id} cameraName={camera.name} />

      <div className="grid gap-4 md:grid-cols-4">
        <ClockCard camera={camera} />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Orientation</CardTitle>
          </CardHeader>
          <CardContent className="text-sm font-medium">
            {camera.heading}° heading • {camera.fovDeg}° FOV • {camera.rangeM}m range
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Preview Path
            </CardTitle>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            {camera.streamPaths?.preview ?? `cam_${camera.id}_preview`}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              AI Substream Path
            </CardTitle>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            {camera.streamPaths?.ai ?? `cam_${camera.id}_ai`}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
