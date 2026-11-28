'use client';

import { Badge } from '@/shared/components/ui/badge';
import { cn } from '@/shared/utils/cn';
import type { CasePriority } from '../types/case.types';

const LABELS: Record<CasePriority, string> = {
  normal: 'Normal',
  high: 'High',
  critical: 'Critical',
};

export function PriorityBadge({
  priority,
  className,
}: {
  priority: CasePriority;
  className?: string;
}) {
  if (priority === 'critical') {
    return (
      <Badge
        className={cn(
          'border-foreground bg-foreground text-background hover:bg-foreground/90',
          className,
        )}
      >
        {LABELS[priority]}
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={cn(
        priority === 'high' && 'border-amber-500/60 text-amber-600 dark:text-amber-400',
        className,
      )}
    >
      {LABELS[priority]}
    </Badge>
  );
}
