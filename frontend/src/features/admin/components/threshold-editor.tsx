'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';

interface Bands {
  low: number;
  medium: number;
  high: number;
}

interface ThresholdProfile {
  scope: string;
  bands: Bands;
  reidOnlyBands: Bands;
}

export function ThresholdEditor() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin', 'thresholds'],
    queryFn: async () => {
      const res = await apiClient.get<ThresholdProfile>('/admin/thresholds');
      return res.data;
    },
    staleTime: 30_000,
  });

  const [bands, setBands] = useState<Bands>({ low: 0.45, medium: 0.62, high: 0.8 });
  const [reidOnly, setReidOnly] = useState<Bands>({ low: 0.55, medium: 0.72, high: 0.88 });

  useEffect(() => {
    if (data) {
      setBands(data.bands);
      setReidOnly(data.reidOnlyBands);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      await apiClient.patch('/admin/thresholds', {
        scope: 'default',
        bands,
        reidOnlyBands: reidOnly,
      });
    },
    onSuccess: () => {
      toast.success('Thresholds updated');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'thresholds'] });
    },
    onError: () => {
      toast.error('Invalid thresholds or step-up required');
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Verification & Band Thresholds</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <p className="text-muted-foreground">
          Candidates at or above {bands.medium.toFixed(2)} are shown as Medium;{' '}
          {bands.high.toFixed(2)} as High.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {(['low', 'medium', 'high'] as const).map((k) => (
            <label key={k} className="space-y-1">
              <span className="capitalize font-medium">{k}</span>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                value={bands[k]}
                onChange={(e) => setBands((b) => ({ ...b, [k]: Number(e.target.value) }))}
                className="w-full rounded border border-border bg-background px-2 py-1"
              />
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {(['low', 'medium', 'high'] as const).map((k) => (
            <label key={k} className="space-y-1">
              <span className="capitalize font-medium">Body-only {k}</span>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                value={reidOnly[k]}
                onChange={(e) => setReidOnly((b) => ({ ...b, [k]: Number(e.target.value) }))}
                className="w-full rounded border border-border bg-background px-2 py-1"
              />
            </label>
          ))}
        </div>
        <Button
          type="button"
          size="sm"
          disabled={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
        >
          Save thresholds
        </Button>
      </CardContent>
    </Card>
  );
}
