import { cn } from '@/shared/utils/cn';

export type StatusDotVariant = 'online' | 'offline' | 'degraded' | 'neutral';

export interface StatusDotProps {
  status: StatusDotVariant;
  label: string;
  className?: string;
}

const DOT_STYLES: Record<StatusDotVariant, string> = {
  online: 'bg-emerald-600 dark:bg-emerald-400',
  offline: 'bg-red-600 dark:bg-red-400',
  degraded: 'bg-amber-500 dark:bg-amber-400',
  neutral: 'bg-neutral-400 dark:bg-neutral-500',
};

export function StatusDot({ status, label, className }: StatusDotProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs font-medium', className)}>
      <span
        aria-hidden="true"
        className={cn('inline-block h-2 w-2 shrink-0 rounded-full', DOT_STYLES[status])}
      />
      <span>{label}</span>
    </span>
  );
}
