'use client';

import { useSightings } from '../hooks/use-sightings';
import type { SightingDto } from '../types/sighting.types';
import { SightingCard } from './sighting-card';

function formatGroupDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function SightingsList({ caseId }: { caseId: string }) {
  const { data, isLoading, error } = useSightings(caseId);

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-lg border border-border bg-muted/40"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        Failed to load sightings.
      </div>
    );
  }

  const sightings = data ?? [];
  if (sightings.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No sightings yet. Search is running.
      </div>
    );
  }

  const grouped = new Map<string, SightingDto[]>();
  for (const s of sightings) {
    const list = grouped.get(s.localDate) ?? [];
    list.push(s);
    grouped.set(s.localDate, list);
  }

  return (
    <div className="space-y-6">
      {Array.from(grouped.entries()).map(([dateKey, items]) => (
        <section key={dateKey} className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {formatGroupDate(dateKey)}
          </h3>
          <div className="space-y-2">
            {items.map((item) => (
              <SightingCard key={item.id} sighting={item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
