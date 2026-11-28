'use client';

import { useSyncExternalStore } from 'react';
import {
  socketClient,
  type SocketConnectionStatus,
  type SocketSnapshot,
} from '@/infrastructure/websocket/socket.client';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip';
import { cn } from '@/shared/utils/cn';

const SERVER_SNAPSHOT: SocketSnapshot = {
  status: 'disconnected',
  disconnectedSince: null,
};

const STATUS_META: Record<SocketConnectionStatus, { label: string; dotClass: string }> = {
  connected: {
    label: 'Realtime connected',
    dotClass: 'bg-emerald-500',
  },
  connecting: {
    label: 'Realtime connecting',
    dotClass: 'bg-amber-500 animate-pulse',
  },
  disconnected: {
    label: 'Realtime disconnected',
    dotClass: 'bg-rose-500',
  },
};

export function ConnectionIndicator() {
  const snapshot = useSyncExternalStore(
    socketClient.subscribe,
    socketClient.getSnapshot,
    () => SERVER_SNAPSHOT,
  );
  const meta = STATUS_META[snapshot.status];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="status"
          aria-label={meta.label}
          data-testid="realtime-connection-indicator"
          data-status={snapshot.status}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md"
        >
          <span className={cn('h-2 w-2 rounded-full', meta.dotClass)} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{meta.label}</TooltipContent>
    </Tooltip>
  );
}
