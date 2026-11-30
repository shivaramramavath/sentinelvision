'use client';

import { cn } from '@/shared/utils/cn';
import type { PublishState } from '../types/stream.types';

function formatElapsed(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const STATE_LABEL: Record<PublishState, string> = {
  idle: 'Ready',
  'requesting-permission': 'Permission',
  connecting: 'Connecting',
  live: 'Live',
  reconnecting: 'Reconnecting',
  stopped: 'Stopped',
  revoked: 'Revoked',
};

const STATE_DOT: Record<PublishState, string> = {
  idle: 'bg-zinc-400',
  'requesting-permission': 'bg-amber-400 animate-pulse',
  connecting: 'bg-amber-400 animate-pulse',
  live: 'bg-emerald-500',
  reconnecting: 'bg-amber-400 animate-pulse',
  stopped: 'bg-zinc-500',
  revoked: 'bg-rose-500',
};

export function StreamStatus({
  state,
  elapsedSec,
  lastHeartbeatAt,
  isRelayed = false,
}: {
  state: PublishState;
  elapsedSec: number;
  lastHeartbeatAt?: string | null;
  isRelayed?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-4 py-3">
      <div className="flex items-center gap-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
          <span className={cn('h-2 w-2 rounded-full', STATE_DOT[state])} />
          <span>{STATE_LABEL[state]}</span>
        </div>
        {lastHeartbeatAt ? (
          <div
            data-testid="mobile-heartbeat-chip"
            className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] text-emerald-300 backdrop-blur-sm"
          >
            Heartbeat OK •{' '}
            {new Date(lastHeartbeatAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </div>
        ) : null}
        {isRelayed ? (
          <div
            data-testid="mobile-relay-chip"
            className="rounded-full bg-amber-950/80 px-2.5 py-1 text-[11px] font-medium text-amber-200 backdrop-blur-sm"
          >
            Using relay (TURN)
          </div>
        ) : null}
      </div>
      <div className="rounded-full bg-black/65 px-3 py-1 font-mono text-xs text-white backdrop-blur-sm">
        {formatElapsed(elapsedSec)}
      </div>
    </div>
  );
}
