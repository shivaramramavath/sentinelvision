'use client';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip';
import { cn } from '@/shared/utils/cn';
import { useCameraStatus, type CameraStatusValue } from '../hooks/use-camera-status';

const STATUS_STYLE: Record<CameraStatusValue, { label: string; dotClass: string }> = {
  online: { label: 'Online', dotClass: 'bg-emerald-500' },
  offline: { label: 'Offline', dotClass: 'bg-rose-500' },
  registered: { label: 'Registered', dotClass: 'bg-zinc-400' },
  disabled: {
    label: 'Disabled',
    dotClass: 'border border-zinc-400 bg-transparent',
  },
};

export function StatusDot({
  cameraId,
  initialStatus,
  lastHeartbeatAt,
  className,
}: {
  cameraId: string;
  initialStatus: CameraStatusValue;
  lastHeartbeatAt?: string;
  className?: string;
}) {
  const { status, lastSeenLabel } = useCameraStatus(cameraId, initialStatus, lastHeartbeatAt);
  const meta = STATUS_STYLE[status] ?? STATUS_STYLE.registered;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          data-testid="camera-status-dot"
          data-camera-status={status}
          className={cn('inline-flex items-center gap-1.5 text-xs', className)}
        >
          <span className={cn('h-2 w-2 rounded-full', meta.dotClass)} />
          <span>{meta.label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{lastSeenLabel}</TooltipContent>
    </Tooltip>
  );
}
