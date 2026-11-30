'use client';

import { PrefetchLink } from '@/shared/components/prefetch-link';
import { VirtualList } from '@/shared/components/virtual-list';
import { BandBadge } from './band-badge';
import { EvidenceThumb } from './evidence-thumb';
import type { CandidateDto } from '../types/candidate.types';

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function CandidateTable({
  candidates,
  isLoading,
}: {
  candidates: CandidateDto[];
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="flex h-20 animate-pulse items-center gap-4 rounded-lg border border-border bg-muted/40 px-4"
          />
        ))}
      </div>
    );
  }

  if (candidates.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No sightings yet
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      <VirtualList
        items={candidates}
        rowHeight={76}
        virtualThreshold={50}
        getKey={(c) => c.id}
        renderRow={(c) => {
          const primaryEvidence = c.evidence.find((e) => e.kind === 'face') ?? c.evidence[0];
          return (
            <div className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-4">
                <EvidenceThumb evidenceId={primaryEvidence?.id} alt={c.cameraName} />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{c.cameraName}</span>
                    <BandBadge band={c.band} />
                    <span className="rounded bg-muted px-2 py-0.5 text-xs capitalize text-muted-foreground">
                      {c.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(c.tsUtc).toLocaleString()} ({formatRelativeTime(c.tsUtc)})
                  </p>
                </div>
              </div>
              <PrefetchLink
                href={`/cases/${c.caseId}/sightings?candidate=${c.id}`}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                Review
              </PrefetchLink>
            </div>
          );
        }}
      />
    </div>
  );
}
