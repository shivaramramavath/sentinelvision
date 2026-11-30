'use client';

import { Trash2 } from 'lucide-react';
import { Can } from '@/features/auth/components/can';
import { PrefetchLink } from '@/shared/components/prefetch-link';
import { VirtualList } from '@/shared/components/virtual-list';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { useCameraMutations } from '../hooks/use-cameras';
import type { MapCamera } from '../types/camera.types';
import { ConsentBadge } from './consent-badge';
import { StatusDot } from './status-dot';

interface CameraTableProps {
  cameras: MapCamera[];
}

export function CameraTable({ cameras }: CameraTableProps) {
  const { deleteCamera } = useCameraMutations();

  if (cameras.length === 0) {
    return (
      <div className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
        No cameras match the current filters.
      </div>
    );
  }

  if (cameras.length > 50) {
    return (
      <div className="rounded-lg border border-border">
        <div className="grid h-11 grid-cols-7 items-center border-b border-border px-4 text-xs font-medium text-muted-foreground">
          <div>Name</div>
          <div>Type</div>
          <div>Status</div>
          <div>Consent</div>
          <div>Last seen</div>
          <div>Offset</div>
          <div className="text-right">Actions</div>
        </div>
        <VirtualList
          items={cameras}
          rowHeight={44}
          virtualThreshold={50}
          getKey={(cam) => cam.id}
          renderRow={(cam) => (
            <div className="grid h-11 grid-cols-7 items-center px-4 text-sm">
              <div className="truncate font-medium">
                <PrefetchLink href={`/cameras/${cam.id}`} className="hover:underline">
                  {cam.name}
                </PrefetchLink>
              </div>
              <div>
                <Badge variant={cam.type === 'cctv' ? 'secondary' : 'outline'}>
                  {cam.type === 'cctv' ? 'CCTV' : 'Mobile'}
                </Badge>
              </div>
              <div>
                <StatusDot
                  cameraId={cam.id}
                  initialStatus={cam.status}
                  lastHeartbeatAt={cam.lastHeartbeatAt}
                />
              </div>
              <div>
                <ConsentBadge state={cam.consent ?? 'missing'} />
              </div>
              <div className="truncate text-xs text-muted-foreground tabular-nums">
                {cam.lastHeartbeatAt ? new Date(cam.lastHeartbeatAt).toLocaleString() : 'Never'}
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                {cam.clockOffsetMs !== undefined ? `${cam.clockOffsetMs} ms` : '—'}
              </div>
              <div className="text-right">
                <Can permission="cameras:manage">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${cam.name}`}
                    disabled={deleteCamera.isPending}
                    onClick={() => deleteCamera.mutate(cam.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </Can>
              </div>
            </div>
          )}
        />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 md:hidden">
        {cameras.map((cam) => (
          <div
            key={cam.id}
            className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <PrefetchLink
                href={`/cameras/${cam.id}`}
                className="inline-flex min-h-[44px] items-center font-medium hover:underline"
              >
                {cam.name}
              </PrefetchLink>
              <Badge variant={cam.type === 'cctv' ? 'secondary' : 'outline'}>
                {cam.type === 'cctv' ? 'CCTV' : 'Mobile'}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <StatusDot
                cameraId={cam.id}
                initialStatus={cam.status}
                lastHeartbeatAt={cam.lastHeartbeatAt}
              />
              <ConsentBadge state={cam.consent ?? 'missing'} />
            </div>
          </div>
        ))}
      </div>
      <div className="hidden rounded-lg border border-border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Consent</TableHead>
              <TableHead>Last seen</TableHead>
              <TableHead>Offset</TableHead>
              <Can permission="cameras:manage">
                <TableHead className="w-16 text-right">Actions</TableHead>
              </Can>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cameras.map((cam) => (
              <TableRow key={cam.id}>
                <TableCell className="font-medium">
                  <PrefetchLink href={`/cameras/${cam.id}`} className="hover:underline">
                    {cam.name}
                  </PrefetchLink>
                </TableCell>
                <TableCell>
                  <Badge variant={cam.type === 'cctv' ? 'secondary' : 'outline'}>
                    {cam.type === 'cctv' ? 'CCTV' : 'Mobile'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <StatusDot
                    cameraId={cam.id}
                    initialStatus={cam.status}
                    lastHeartbeatAt={cam.lastHeartbeatAt}
                  />
                </TableCell>
                <TableCell>
                  <ConsentBadge state={cam.consent ?? 'missing'} />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground tabular-nums">
                  {cam.lastHeartbeatAt ? new Date(cam.lastHeartbeatAt).toLocaleString() : 'Never'}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground tabular-nums">
                  {cam.clockOffsetMs !== undefined ? `${cam.clockOffsetMs} ms` : '—'}
                </TableCell>
                <Can permission="cameras:manage">
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${cam.name}`}
                      disabled={deleteCamera.isPending}
                      onClick={() => deleteCamera.mutate(cam.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </Can>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
