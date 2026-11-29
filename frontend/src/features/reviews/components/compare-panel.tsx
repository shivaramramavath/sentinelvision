'use client';

import { useCompareSightings } from '../hooks/use-reviews';

export function ComparePanel({
  leftLabel = 'Previous / Reference',
  rightLabel = 'New sighting',
  sightingA,
  sightingB,
}: {
  leftLabel?: string;
  rightLabel?: string;
  sightingA?: string;
  sightingB?: string;
}) {
  const { data, isLoading } = useCompareSightings(sightingA, sightingB);

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div className="grid grid-cols-2 gap-4 text-xs font-medium text-muted-foreground">
        <div className="rounded border border-border bg-muted/30 p-3 text-center">{leftLabel}</div>
        <div className="rounded border border-border bg-muted/30 p-3 text-center">{rightLabel}</div>
      </div>

      {isLoading ? (
        <p className="text-xs text-muted-foreground">Computing similarity…</p>
      ) : data ? (
        <div className="space-y-1 text-xs">
          <div className="flex flex-wrap gap-4">
            <span>
              Face similarity:{' '}
              <strong>{data.face_sim !== null ? data.face_sim.toFixed(2) : 'Unavailable'}</strong>
            </span>
            <span>
              Body similarity:{' '}
              <strong>{data.reid_sim !== null ? data.reid_sim.toFixed(2) : 'Unavailable'}</strong>
            </span>
          </div>
          <p className="text-muted-foreground">{data.note}</p>
          {data.exceedsClothingWindow && (
            <p className="text-amber-700 dark:text-amber-300">
              Gap exceeds 12h clothing window; body similarity should not be relied on alone.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
