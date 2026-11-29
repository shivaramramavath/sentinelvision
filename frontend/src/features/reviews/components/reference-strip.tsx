'use client';

import { useSightingImageUrl } from '@/features/sightings/hooks/use-sightings';
import type { SightingImageRef } from '@/features/sightings/types/sighting.types';

function RefThumb({ sightingId, image }: { sightingId: string; image: SightingImageRef }) {
  const { data } = useSightingImageUrl(sightingId, image.id);
  if (!data?.url) {
    return (
      <div className="flex h-20 w-20 items-center justify-center rounded border border-border bg-muted text-[10px] text-muted-foreground">
        {image.kind}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={data.url}
      alt={`Reference ${image.kind}`}
      className="h-20 w-20 rounded border border-border object-cover"
    />
  );
}

export function ReferenceStrip({
  sightingId,
  images,
}: {
  sightingId: string;
  images: SightingImageRef[];
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Reference strip</p>
      <div className="flex flex-wrap gap-2">
        {images.slice(0, 4).map((img) => (
          <RefThumb key={img.id} sightingId={sightingId} image={img} />
        ))}
      </div>
    </div>
  );
}
