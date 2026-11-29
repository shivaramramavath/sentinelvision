'use client';

import { useSightingImageUrl } from '../hooks/use-sightings';
import type { SightingImageRef } from '../types/sighting.types';

function SightingCropThumb({ sightingId, image }: { sightingId: string; image: SightingImageRef }) {
  const { data } = useSightingImageUrl(sightingId, image.id);
  if (!data?.url) {
    return (
      <div className="flex h-14 w-14 items-center justify-center rounded border border-border bg-muted text-[10px] text-muted-foreground">
        {image.kind}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={data.url}
      alt={`Sighting ${image.kind}`}
      className="h-14 w-14 rounded border border-border object-cover"
    />
  );
}

export function ImageStrip({
  sightingId,
  images,
}: {
  sightingId: string;
  images: SightingImageRef[];
}) {
  if (images.length === 0) {
    return (
      <div className="flex h-14 w-14 items-center justify-center rounded border border-border bg-muted text-[10px] text-muted-foreground">
        No image
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {images.slice(0, 4).map((img) => (
        <SightingCropThumb key={img.id} sightingId={sightingId} image={img} />
      ))}
    </div>
  );
}
