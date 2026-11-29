'use client';

import { BandBadge } from './band-badge';
import { EvidenceThumb } from './evidence-thumb';
import type { CandidateDto } from '../types/candidate.types';

export function CandidateCard({ candidate }: { candidate: CandidateDto }) {
  const primaryEvidence =
    candidate.evidence.find((e) => e.kind === 'face') ?? candidate.evidence[0];

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start gap-4">
        <EvidenceThumb evidenceId={primaryEvidence?.id} alt={candidate.cameraName} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{candidate.cameraName}</span>
            <BandBadge band={candidate.band} />
            <span className="rounded bg-muted px-2 py-0.5 text-xs capitalize text-muted-foreground">
              {candidate.status.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {new Date(candidate.tsUtc).toLocaleString()}
          </p>
          {candidate.explanationText.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
              {candidate.explanationText.slice(0, 3).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
