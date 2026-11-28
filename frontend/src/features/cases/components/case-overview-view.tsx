'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useCase } from '../hooks/use-cases';

export function CaseOverviewView({ caseId }: { caseId: string }) {
  const { data: c, isLoading } = useCase(caseId);

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-lg" />;
  }

  if (!c) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Person profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Age</span>
            <span>{c.age ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Gender</span>
            <span className="capitalize">{c.gender ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Height</span>
            <span>{c.heightCm ? `${c.heightCm} cm` : '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Clothing</span>
            <span>{c.clothing ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Bag / items</span>
            <span>{c.bag ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Distinguishing marks</span>
            <span>{c.distinguishingMarks ?? '—'}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2">
            <span className="text-muted-foreground">Auto-verify</span>
            <span>{c.autoVerify ? 'Enabled' : 'Disabled'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Allow training</span>
            <span>{c.allowTraining ? 'Yes' : 'No'}</span>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Last seen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {c.lastSeen ? (
              <>
                <p className="font-medium">{c.lastSeen.placeText}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {new Date(c.lastSeen.time).toLocaleString()}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  {c.lastSeen.lat.toFixed(5)}, {c.lastSeen.lng.toFixed(5)}
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">No last-seen location recorded.</p>
            )}
          </CardContent>
        </Card>

        {c.reporter && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reporter contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{c.reporter.name}</p>
              <p className="text-muted-foreground">{c.reporter.relation}</p>
              <p className="font-mono text-xs">{c.reporter.phone}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
