import { Skeleton } from '@/shared/components/ui/skeleton';
import { ChartSkeleton } from './chart-skeleton';
import { TableSkeleton } from './table-skeleton';

export interface DashboardSkeletonProps {
  cards?: number;
  rows?: number;
  columns?: number;
}

export function DashboardSkeleton({ cards = 4, rows = 5, columns = 4 }: DashboardSkeletonProps) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-2 border-b border-border pb-4">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div key={`kpi-${idx}`} className="space-y-2 rounded-lg border border-border p-4">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <TableSkeleton rows={rows} columns={columns} />
      </div>
    </div>
  );
}
