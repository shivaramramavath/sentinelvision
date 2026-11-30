'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';

export function RetentionForm() {
  const [days, setDays] = useState({
    candidates: 90,
    sightings: 180,
    evidence: 365,
    notifications: 180,
    reports: 365,
    trainingData: 90,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Retention Policy (Days)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <p className="text-muted-foreground">
          Items older than the configured retention period are deleted nightly unless held by a
          legal hold.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(days) as Array<keyof typeof days>).map((k) => (
            <label key={k} className="space-y-1">
              <span className="capitalize font-medium">{k} (days)</span>
              <input
                type="number"
                min={1}
                value={days[k]}
                onChange={(e) => setDays((d) => ({ ...d, [k]: Number(e.target.value) }))}
                className="w-full rounded border border-border bg-background px-2 py-1"
              />
            </label>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
