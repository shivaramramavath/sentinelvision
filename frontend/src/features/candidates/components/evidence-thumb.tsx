'use client';

import { useEvidenceSignedUrl } from '../hooks/use-candidates';

export function EvidenceThumb({
  evidenceId,
  alt = 'Sighting crop',
}: {
  evidenceId?: string;
  alt?: string;
}) {
  const { data } = useEvidenceSignedUrl(evidenceId);

  if (!evidenceId || !data?.url) {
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
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={data.url}
      alt={alt}
      className="h-14 w-14 shrink-0 rounded-md border border-border object-cover"
    />
  );
}
