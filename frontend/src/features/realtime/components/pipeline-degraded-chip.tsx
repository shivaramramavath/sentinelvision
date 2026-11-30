'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { Can } from '@/features/auth/components/can';

export function PipelineDegradedChip({ degraded }: { degraded: boolean }) {
  if (!degraded) return null;

  return (
    <Can permission="audit:read">
      <Link
        href="/admin/system"
        data-testid="pipeline-degraded-chip"
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-600 hover:bg-amber-500/20 dark:text-amber-400"
      >
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Pipeline degraded</span>
      </Link>
    </Can>
  );
}
