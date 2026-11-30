'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Copy, ShieldCheck, XCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Skeleton } from '@/shared/components/ui/skeleton';

interface EvidenceItem {
  id: string;
  caseId: string;
  candidateId?: string;
  kind: string;
  sha256: string;
  createdAt: string;
}

interface VerifyResult {
  evidenceId: string;
  match: boolean;
  storedHash: string;
  computedHash: string;
  ledgerMatch: boolean;
  checkedAt: string;
}

export function EvidenceBrowser() {
  const [caseId, setCaseId] = useState('');
  const [kind, setKind] = useState('');
  const [selected, setSelected] = useState<EvidenceItem | null>(null);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['evidence', caseId, kind],
    queryFn: async () => {
      const res = await apiClient.get<EvidenceItem[]>('/evidence', {
        params: {
          ...(caseId ? { caseId } : {}),
          ...(kind ? { kind } : {}),
        },
      });
      return res.data;
    },
    staleTime: 20_000,
  });

  const verifyMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post<VerifyResult>(`/evidence/${id}/verify`);
      return res.data;
    },
    onSuccess: (res) => {
      setVerifyResult(res);
    },
    onError: () => {
      toast.error('Evidence verification failed');
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Filter by Case ID"
          value={caseId}
          onChange={(e) => setCaseId(e.target.value)}
          className="max-w-xs"
        />
        <Input
          placeholder="Kind (face, body, context)"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="max-w-xs"
        />
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
          No evidence items match the current filters.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelected(item);
                setVerifyResult(null);
              }}
              className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3 text-left hover:bg-muted/40"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary">{item.kind}</Badge>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {item.sha256.slice(0, 10)}…
                </span>
              </div>
              <p className="truncate text-xs font-medium text-foreground">Case {item.caseId}</p>
              <p className="text-[11px] text-muted-foreground">
                {new Date(item.createdAt).toLocaleString()}
              </p>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Evidence {selected.id}</h3>
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelected(null)}>
              Close
            </Button>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-muted-foreground">{selected.sha256}</span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Copy SHA-256"
              onClick={() => {
                void navigator.clipboard?.writeText(selected.sha256);
                toast.success('SHA-256 copied');
              }}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={verifyMutation.isPending}
            onClick={() => verifyMutation.mutate(selected.id)}
          >
            <ShieldCheck className="mr-1.5 h-4 w-4" />
            Verify integrity
          </Button>
          {verifyResult && (
            <div
              className={`rounded-md border p-3 text-xs ${
                verifyResult.match
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-destructive/40 bg-destructive/10'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {verifyResult.match ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span>Match</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-destructive" />
                    <span>Mismatch</span>
                  </>
                )}
              </div>
              <p className="mt-1 font-mono">Stored: {verifyResult.storedHash}</p>
              <p className="font-mono">Computed: {verifyResult.computedHash}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
