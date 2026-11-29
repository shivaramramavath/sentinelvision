'use client';

import { BandBadge } from '@/features/candidates/components/band-badge';
import type { Band } from '@/features/candidates/types/candidate.types';
import type { SightingDto } from '@/features/sightings/types/sighting.types';
import { cn } from '@/shared/utils/cn';

export function ReviewQueueItem({
  sighting,
  selected,
  kind,
  claimedBy,
  onSelect,
}: {
  sighting: SightingDto;
  selected: boolean;
  kind: 'needs_human' | 'spot_check';
  claimedBy?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'w-full border-b border-border p-3 text-left transition-colors hover:bg-muted/50',
        selected && 'bg-muted/80',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{sighting.cameraName}</span>
        <BandBadge band={(sighting.band as Band) ?? 'medium'} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
        {kind === 'needs_human' ? (
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden />
            Needs your decision
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-muted-foreground">Spot check</span>
        )}
        {claimedBy && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            Claimed
          </span>
        )}
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {new Date(sighting.firstSeenUtc).toLocaleString()}
      </p>
    </button>
  );
}
