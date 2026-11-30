'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';

interface AccessReviewReport {
  generatedAt: string;
  windowDays: number;
  byActor: Array<{ actorId: string; actions: number }>;
}

export function AccessReviewCard() {
  const { data } = useQuery({
    queryKey: ['admin', 'compliance', 'access-review'],
    queryFn: async () => {
      const res = await apiClient.get<AccessReviewReport>('/admin/compliance/access-review');
      return res.data;
    },
    staleTime: 60_000,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Monthly Access Review</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">
        {!data || data.byActor.length === 0 ? (
          'No audit activity recorded in the current 30-day window.'
        ) : (
          <ul className="space-y-1">
            {data.byActor.slice(0, 10).map((a) => (
              <li key={a.actorId} className="flex justify-between">
                <span className="font-mono text-foreground">{a.actorId}</span>
                <span>{a.actions} actions</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
