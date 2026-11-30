'use client';

import { OptimizedImage } from '@/shared/components/optimized-image';
import { useEvidenceSignedUrl } from '../hooks/use-candidates';

export function EvidenceThumb({
  evidenceId,
  alt = 'Sighting crop',
}: {
  evidenceId?: string;
  alt?: string;
}) {
  const { data } = useEvidenceSignedUrl(evidenceId);
  const resolvedUrl =
    (data as { thumbUrl?: string; url?: string } | undefined)?.thumbUrl ?? data?.url;

  if (!evidenceId || !resolvedUrl) {
    return (
      <div
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-[10px] text-muted-foreground"
        aria-label={alt}
      >
        No crop
      </div>
    );
  }

  return (
    <OptimizedImage
      src={resolvedUrl}
      alt={alt}
      transformWidth={112}
      className="h-14 w-14 shrink-0 border border-border"
    />
  );
}
