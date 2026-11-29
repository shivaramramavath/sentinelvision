'use client';

import type { SightingDto } from '@/features/sightings/types/sighting.types';
import { ReviewQueueItem } from './review-queue-item';

const BAND_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

export function ReviewQueue({
  items,
  kind,
  selectedId,
  onSelect,
}: {
  items: SightingDto[];
  kind: 'needs_human' | 'spot_check';
  selectedId?: string;
  onSelect: (item: SightingDto) => void;
}) {
  const sorted = [...items].sort((a, b) => {
    const ba = BAND_RANK[a.band] ?? 3;
    const bb = BAND_RANK[b.band] ?? 3;
    if (ba !== bb) return ba - bb;
    return new Date(b.firstSeenUtc).getTime() - new Date(a.firstSeenUtc).getTime();
  });

  if (sorted.length === 0) {
    return <div className="p-6 text-center text-xs text-muted-foreground">Queue is clear.</div>;
  }

  return (
    <div className="divide-y divide-border">
      {sorted.map((item) => (
        <ReviewQueueItem
          key={item.id}
          sighting={item}
          kind={kind}
          selected={item.id === selectedId}
          onSelect={() => onSelect(item)}
        />
      ))}
    </div>
  );
}
