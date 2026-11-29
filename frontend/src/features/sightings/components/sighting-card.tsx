'use client';

import { ImageStrip } from './image-strip';
import { SightingStatusBadge } from './sighting-status-badge';
import type { SightingDto } from '../types/sighting.types';

export function SightingCard({ sighting }: { sighting: SightingDto }) {
  const start = new Date(sighting.firstSeenUtc).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const end = new Date(sighting.lastSeenUtc).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-foreground">{sighting.cameraName}</span>
            <SightingStatusBadge status={sighting.status} />
            <span className="text-xs text-muted-foreground">
              {start === end ? start : `${start} – ${end}`} ({sighting.candidateCount} hits)
            </span>
          </div>
          {sighting.status === 'unverified' && sighting.reasons.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
              {sighting.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </div>
        <ImageStrip sightingId={sighting.id} images={sighting.images} />
      </div>
    </div>
  );
}
