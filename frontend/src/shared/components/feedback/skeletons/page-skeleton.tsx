import { Skeleton } from '@/shared/components/ui/skeleton';
import { TableSkeleton } from './table-skeleton';

export interface PageSkeletonProps {
  rows?: number;
  columns?: number;
}

export function PageSkeleton({ rows = 8, columns = 4 }: PageSkeletonProps) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <TableSkeleton rows={rows} columns={columns} />
    </div>
  );
}
