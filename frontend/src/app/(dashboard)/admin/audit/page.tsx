'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';

interface AuditRow {
  seq: number;
  type: string;
  actorId?: string;
  subjectType?: string;
  subjectId?: string;
  ts: string;
}

export default function AdminAuditPage() {
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: async () => {
      const res = await apiClient.get<{ items: AuditRow[] }>('/admin/audit', {
        params: { limit: 50 },
      });
      return res.data.items ?? [];
    },
    staleTime: 15_000,
  });

  const verifyMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.get<{ ok: boolean; checked: number; firstBadSeq?: number }>(
        '/admin/audit/verify',
      );
      return res.data;
    },
    onSuccess: (res) => {
      setVerifyMsg(
        res.ok
          ? `Verified ${res.checked} entries`
          : `Chain mismatch at seq ${res.firstBadSeq ?? 'unknown'}`,
      );
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Ledger"
        description="Append-only security & compliance log with hash-chain verification."
        actions={
          <Button type="button" size="sm" onClick={() => verifyMutation.mutate()}>
            <ShieldCheck className="mr-1.5 h-4 w-4" />
            Verify chain
          </Button>
        }
      />
      {verifyMsg && (
        <div className="rounded-md border border-border bg-muted/40 px-4 py-2 text-xs font-medium">
          {verifyMsg}
        </div>
      )}
      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {(data ?? []).map((row) => (
          <div
            key={row.seq}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
          >
            <div>
              <span className="font-mono text-muted-foreground">#{row.seq}</span>{' '}
              <span className="font-medium text-foreground">{row.type}</span>
            </div>
            <span className="text-muted-foreground">{new Date(row.ts).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
