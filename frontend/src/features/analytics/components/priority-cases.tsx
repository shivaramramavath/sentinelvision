'use client';

import Link from 'next/link';
import { usePriorityCases } from '../hooks/use-analytics';

export function PriorityCases() {
  const { data, isLoading, error } = usePriorityCases();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded bg-muted/40" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
        Failed to load priority cases.
      </div>
    );
  }

  const items = data ?? [];
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        No active priority cases.
      </div>
    );
  }

  return (
    <div className="divide-y divide-border rounded-lg border border-border bg-card">
      {items.map((c) => (
        <Link
          key={c.id}
          href={`/cases/${c.id}/overview`}
          className="flex items-center justify-between gap-3 p-3 hover:bg-muted/40"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground">{c.personName}</span>
              <span className="text-[11px] text-muted-foreground">{c.caseNumber}</span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                {c.priority}
              </span>
            </div>
            {c.lastSeenSummary && (
              <p className="mt-0.5 text-[11px] text-muted-foreground">{c.lastSeenSummary}</p>
            )}
          </div>
          <span className="text-xs text-muted-foreground">Open</span>
        </Link>
      ))}
    </div>
  );
}
