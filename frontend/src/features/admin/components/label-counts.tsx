'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';

export function LabelCounts({ counts }: { counts: Record<string, number> }) {
  const entries = Object.entries(counts);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Label Counts by Source</CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-xs text-muted-foreground">No calibration labels recorded yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {entries.map(([source, count]) => (
              <div key={source} className="rounded-md border border-border p-3">
                <p className="text-xs capitalize text-muted-foreground">
                  {source.replace(/_/g, ' ')}
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground">{count}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
