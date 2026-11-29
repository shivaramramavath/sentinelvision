import { cn } from '@/shared/utils/cn';
import type { SightingStatus } from '../types/sighting.types';

const STATUS_STYLE: Record<SightingStatus, { label: string; classes: string }> = {
  confirmed: {
    label: 'Confirmed',
    classes: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  ml_verified: {
    label: 'ML-verified',
    classes: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  unverified: {
    label: 'Needs check',
    classes: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  rejected: {
    label: 'Rejected',
    classes: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
};

export function SightingStatusBadge({ status }: { status: SightingStatus }) {
  const cfg = STATUS_STYLE[status] ?? STATUS_STYLE.unverified;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        cfg.classes,
      )}
    >
      {cfg.label}
    </span>
  );
}
