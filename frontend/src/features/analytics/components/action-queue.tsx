'use client';

import Link from 'next/link';
import { useActionQueue } from '../hooks/use-analytics';

export function ActionQueue() {
  const { data, isLoading, error } = useActionQueue();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded bg-muted/40" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
        Failed to load action queue.
      </div>
    );
  }

  return (
    <div className="divide-y divide-border rounded-lg border border-border bg-card">
      {(data ?? []).map((item) => (
        <Link
          key={item.kind}
          href={item.href}
          className="flex items-center justify-between p-3 hover:bg-muted/40"
        >
          <span className="text-xs font-medium text-foreground">{item.label}</span>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
            {item.count}
          </span>
        </Link>
      ))}
    </div>
  );
}
