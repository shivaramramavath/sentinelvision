'use client';

import { useState } from 'react';
import { BandBadge } from '@/features/candidates/components/band-badge';
import type { Band } from '@/features/candidates/types/candidate.types';
import type { SightingDto } from '@/features/sightings/types/sighting.types';
import { ReasonChips } from '@/features/verification/components/reason-chips';
import { useReviewActions, useReviewShortcuts } from '../hooks/use-reviews';
import { ComparePanel } from './compare-panel';
import { DecisionBar } from './decision-bar';
import { ReferenceStrip } from './reference-strip';
import { RejectDialog } from './reject-dialog';
import { SightingViewer } from './sighting-viewer';

export function ReviewPanel({
  sighting,
  previousSightingId,
  onCompleted,
}: {
  sighting: SightingDto;
  previousSightingId?: string;
  onCompleted?: (message: string) => void;
}) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const { confirm, reject } = useReviewActions();

  const handleConfirm = async () => {
    await confirm.mutateAsync({ id: sighting.id });
    onCompleted?.('Sighting confirmed');
  };

  const handleReject = async (note?: string) => {
    await reject.mutateAsync({ id: sighting.id, note });
    setRejectOpen(false);
    onCompleted?.('Sighting rejected');
  };

  useReviewShortcuts({
    onConfirm: () => void handleConfirm(),
    onReject: () => setRejectOpen(true),
    disabled: rejectOpen || confirm.isPending || reject.isPending,
  });

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">{sighting.cameraName}</h2>
            <p className="text-xs text-muted-foreground">
              {new Date(sighting.firstSeenUtc).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <BandBadge band={(sighting.band as Band) ?? 'medium'} />
            <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              Possible match
            </span>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <ReferenceStrip sightingId={sighting.id} images={sighting.images} />
          <SightingViewer sightingId={sighting.id} images={sighting.images} />
        </div>

        {sighting.reasons.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">Why this was flagged</p>
            <ReasonChips reasons={sighting.reasons} />
          </div>
        )}

        <ComparePanel sightingA={previousSightingId ?? sighting.id} sightingB={sighting.id} />
      </div>

      <DecisionBar
        isPending={confirm.isPending || reject.isPending}
        onReject={() => setRejectOpen(true)}
        onConfirm={() => void handleConfirm()}
      />

      <RejectDialog
        open={rejectOpen}
        onCancel={() => setRejectOpen(false)}
        onConfirm={(note) => void handleReject(note)}
      />
    </div>
  );
}
