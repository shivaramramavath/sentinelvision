'use client';

import { useState } from 'react';
import { useSightingImageUrl } from '@/features/sightings/hooks/use-sightings';
import type { SightingImageRef } from '@/features/sightings/types/sighting.types';

export function SightingViewer({
  sightingId,
  images,
}: {
  sightingId: string;
  images: SightingImageRef[];
}) {
  const [showBox, setShowBox] = useState(true);
  const primary =
    images.find((i) => i.kind === 'context') ?? images.find((i) => i.kind === 'face') ?? images[0];
  const { data } = useSightingImageUrl(sightingId, primary?.id);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">Sighting viewer</p>
        <button
          type="button"
          onClick={() => setShowBox((prev) => !prev)}
          className="rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
        >
          {showBox ? 'Hide box' : 'Show box'}
        </button>
      </div>
      <div className="relative flex h-48 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
        {data?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.url} alt="Sighting crop" className="h-full w-full object-contain" />
        ) : (
          <span className="text-xs text-muted-foreground">No sighting image available</span>
        )}
        {showBox && data?.url && (
          <div className="pointer-events-none absolute inset-6 rounded border-2 border-emerald-400/80" />
        )}
      </div>
    </div>
  );
}
