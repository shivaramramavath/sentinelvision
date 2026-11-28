'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useCase } from '../hooks/use-cases';

export function CaseActivityView({ caseId }: { caseId: string }) {
  const { data: c, isLoading } = useCase(caseId);

  if (isLoading) {
    return <Skeleton className="h-48 w-full rounded-lg" />;
  }

  if (!c) return null;

  const events: Array<{ label: string; at: string; detail?: string }> = [
    { label: 'Case created (Draft)', at: c.createdAt },
  ];
  if (c.activatedAt) {
    events.push({ label: 'Case activated', at: c.activatedAt });
  }
  if (c.closedAt) {
    events.push({
      label: 'Case closed',
      at: c.closedAt,
      detail: c.closeReason,
    });
  }
  events.push({ label: 'Last updated', at: c.updatedAt });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Lifecycle &amp; Activity</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {events.map((ev, idx) => (
          <div
            key={`${ev.label}-${idx}`}
            className="flex items-start justify-between border-b border-border pb-2 last:border-none last:pb-0 text-sm"
          >
            <div>
              <p className="font-medium">{ev.label}</p>
              {ev.detail && <p className="text-xs text-muted-foreground">{ev.detail}</p>}
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {new Date(ev.at).toLocaleString()}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
