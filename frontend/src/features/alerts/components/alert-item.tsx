'use client';

import Link from 'next/link';
import { ReasonChips } from '@/features/verification/components/reason-chips';
import { cn } from '@/shared/utils/cn';
import type { AlertDto } from '../types/alert.types';

function formatRelative(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function AlertItem({
  alert,
  onSelect,
}: {
  alert: AlertDto;
  onSelect: (alert: AlertDto) => void;
}) {
  const unread = !alert.readAt;
  const href = alert.caseId
    ? alert.actionRequired
      ? `/cases/${alert.caseId}/sightings?verify=${alert.sightingId ?? ''}`
      : `/cases/${alert.caseId}/sightings?sighting=${alert.sightingId ?? ''}`
    : '/alerts';

  return (
    <Link
      href={href}
      onClick={() => onSelect(alert)}
      className={cn(
        'block border-l-2 p-4 transition-opacity duration-150 hover:bg-muted/40',
        unread ? 'border-l-foreground bg-card' : 'border-l-transparent bg-card/60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {alert.actionRequired ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden />
                Needs your decision
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-muted-foreground/50" aria-hidden />
                Info
              </span>
            )}
            {alert.band === 'high' && (
              <span className="rounded border border-foreground/30 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground">
                High priority
              </span>
            )}
          </div>
          <p className={cn('text-sm text-foreground', unread && 'font-semibold')}>{alert.title}</p>
          {alert.body && <p className="truncate text-xs text-muted-foreground">{alert.body}</p>}
          {alert.actionRequired && alert.reasons.length > 0 && (
            <div className="pt-1">
              <ReasonChips reasons={alert.reasons} />
            </div>
          )}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatRelative(alert.createdAt)}
        </span>
      </div>
    </Link>
  );
}
