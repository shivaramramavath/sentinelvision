'use client';

import { useState } from 'react';
import { useReviewQueue, useSpotCheckQueue } from '../hooks/use-reviews';
import { ReviewPanel } from './review-panel';
import { ReviewQueue } from './review-queue';

export function ReviewWorkspace({ initialId }: { initialId?: string }) {
  const [tab, setTab] = useState<'needs_human' | 'spot_check'>('needs_human');
  const [selectedId, setSelectedId] = useState<string | undefined>(initialId);
  const [toast, setToast] = useState<string | null>(null);

  const needsHuman = useReviewQueue();
  const spotChecks = useSpotCheckQueue();

  const items = tab === 'needs_human' ? (needsHuman.data ?? []) : (spotChecks.data ?? []);
  const active = items.find((i) => i.id === selectedId) ?? items[0] ?? undefined;

  return (
    <div className="space-y-4">
      {toast && (
        <div
          role="status"
          className="rounded-md border border-border bg-card px-4 py-2 text-xs text-foreground shadow-sm"
        >
          {toast}
        </div>
      )}

      <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
        <button
          type="button"
          onClick={() => setTab('needs_human')}
          className={`rounded px-3 py-1.5 text-xs font-medium ${tab === 'needs_human' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
        >
          Needs human ({needsHuman.data?.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('spot_check')}
          className={`rounded px-3 py-1.5 text-xs font-medium ${tab === 'spot_check' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
        >
          Spot checks ({spotChecks.data?.length ?? 0})
        </button>
      </div>

      <div className="grid overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-[360px_1fr]">
        <div className="border-b border-border lg:border-b-0 lg:border-r">
          <ReviewQueue
            items={items}
            kind={tab}
            selectedId={active?.id}
            onSelect={(item) => setSelectedId(item.id)}
          />
        </div>
        <div>
          {active ? (
            <ReviewPanel
              sighting={active}
              onCompleted={(msg) => {
                setToast(msg);
                setSelectedId(undefined);
              }}
            />
          ) : (
            <div className="p-12 text-center text-sm text-muted-foreground">
              Select a sighting to review.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
