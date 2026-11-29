'use client';

import { useState } from 'react';
import { useAlerts, useMarkAlertRead, useMarkAllAlertsRead } from '../hooks/use-alerts';
import { AlertItem } from './alert-item';

export function AlertList() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { data, isLoading, error, liveAnnouncement } = useAlerts({
    unreadOnly,
    limit: 50,
  });
  const markRead = useMarkAlertRead();
  const markAllRead = useMarkAllAlertsRead();

  return (
    <div className="space-y-4">
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
          <button
            type="button"
            onClick={() => setUnreadOnly(false)}
            className={`rounded px-3 py-1 text-xs font-medium ${!unreadOnly ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setUnreadOnly(true)}
            className={`rounded px-3 py-1 text-xs font-medium ${unreadOnly ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            Unread
          </button>
        </div>

        <button
          type="button"
          onClick={() => markAllRead.mutate()}
          disabled={markAllRead.isPending}
          className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
        >
          Mark all as read
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-lg border border-border bg-muted/40"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          Failed to load alerts.
        </div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No alerts to display.
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {data!.items.map((alert) => (
            <AlertItem
              key={alert.id}
              alert={alert}
              onSelect={(a) => {
                if (!a.readAt) markRead.mutate(a.id);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
