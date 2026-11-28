'use client';

import Link from 'next/link';
import { useMyDevice } from '@/features/devices/hooks/use-my-device';
import { StatusDot } from '@/shared/components/data-display/status-dot';
import { CardSkeleton } from '@/shared/components/feedback/skeletons';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { RegisterDeviceForm } from './register-device-form';

const GUIDANCE: Record<
  string,
  { title: string; copy: string; dot: 'online' | 'degraded' | 'offline' }
> = {
  pending: {
    title: 'Pending',
    copy: 'An administrator must approve this device.',
    dot: 'degraded',
  },
  approved: {
    title: 'Approved',
    copy: 'This device is authorized to publish live video.',
    dot: 'online',
  },
  rejected: {
    title: 'Rejected',
    copy: 'Your device request was rejected by an administrator.',
    dot: 'offline',
  },
  revoked: {
    title: 'Revoked',
    copy: 'Access for this device has been revoked.',
    dot: 'offline',
  },
};

export function DeviceStatusCard() {
  const { data: device, isLoading, refetch } = useMyDevice();

  if (isLoading) {
    return <CardSkeleton />;
  }

  if (!device) {
    return <RegisterDeviceForm onRegistered={() => void refetch()} />;
  }

  const info = GUIDANCE[device.approvalStatus] ?? GUIDANCE.pending;

  return (
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <StatusDot status={info.dot} label={device.name} />
        </div>
        <CardTitle className="text-2xl font-semibold tracking-tight">{info.title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{info.copy}</p>

        {device.approvalStatus === 'pending' ? (
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-foreground" />
          </div>
        ) : null}

        {device.approvalStatus === 'approved' ? (
          <Button asChild className="h-12 w-full bg-black text-white hover:bg-black/90">
            <Link href="/mobile/stream">Start streaming</Link>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
