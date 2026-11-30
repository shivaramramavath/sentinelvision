'use client';

import { useMutation } from '@tanstack/react-query';
import { Download, FileText } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';

interface ReportItem {
  id: string;
  caseId: string;
  status: 'queued' | 'ready' | 'failed';
  signedUrl?: string;
  sha256?: string;
  createdAt: string;
}

export function ReportList({ caseId }: { caseId: string }) {
  const [reports, setReports] = useState<ReportItem[]>([]);

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<ReportItem>(`/reports/case/${caseId}`);
      return res.data;
    },
    onSuccess: (created) => {
      setReports((prev) => [created, ...prev]);
      toast.success('Case report queued');
    },
    onError: () => {
      toast.error('Failed to queue case report');
    },
  });

  const refreshReport = async (id: string) => {
    const res = await apiClient.get<ReportItem>(`/reports/${id}`);
    setReports((prev) => prev.map((r) => (r.id === id ? res.data : r)));
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">Case Reports</h3>
        <Button
          type="button"
          size="sm"
          disabled={generateMutation.isPending}
          onClick={() => generateMutation.mutate()}
        >
          <FileText className="mr-1.5 h-4 w-4" />
          Generate report
        </Button>
      </div>
      {reports.length === 0 ? (
        <p className="text-xs text-muted-foreground">No reports generated in this session.</p>
      ) : (
        <div className="divide-y divide-border rounded-md border border-border">
          {reports.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
              <div>
                <span className="font-mono">{r.id}</span>
                <Badge className="ml-2" variant={r.status === 'ready' ? 'secondary' : 'outline'}>
                  {r.status}
                </Badge>
              </div>
              <div className="flex gap-2">
                {r.status === 'queued' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => void refreshReport(r.id)}
                  >
                    Refresh
                  </Button>
                )}
                {r.status === 'ready' && r.signedUrl && (
                  <a
                    href={r.signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 hover:bg-muted"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
