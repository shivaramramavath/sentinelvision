'use client';

import { cn } from '@/shared/utils/cn';
import type { CaseStatus } from '../types/case.types';

const META: Record<CaseStatus, { label: string; dot: string }> = {
  draft: { label: 'Draft', dot: 'bg-zinc-400' },
  active: { label: 'Active', dot: 'bg-emerald-500' },
  found: { label: 'Found', dot: 'bg-blue-500' },
  closed: { label: 'Closed', dot: 'bg-zinc-500' },
};

export function StatusBadge({ status, className }: { status: CaseStatus; className?: string }) {
  const m = META[status] ?? META.draft;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', className)}>
      <span className={cn('h-2 w-2 rounded-full', m.dot)} />
      <span>{m.label}</span>
    </span>
  );
}
