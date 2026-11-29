import { cn } from '@/shared/utils/cn';
import type { Band } from '../types/candidate.types';

const BAND_CONFIG: Record<Band, { label: string; dot: string; border: string }> = {
  high: {
    label: 'High',
    dot: 'bg-emerald-500',
    border: 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
  },
  medium: {
    label: 'Medium',
    dot: 'bg-amber-500',
    border: 'border-amber-500/40 text-amber-700 dark:text-amber-300',
  },
  low: {
    label: 'Low',
    dot: 'bg-slate-400',
    border: 'border-border text-muted-foreground',
  },
};

export function BandBadge({ band }: { band: Band }) {
  const cfg = BAND_CONFIG[band] ?? BAND_CONFIG.low;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        cfg.border,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} aria-hidden />
      {cfg.label}
    </span>
  );
}
