import { Skeleton } from '@/shared/components/ui/skeleton';

export interface ChartSkeletonProps {
  bars?: number;
}

export function ChartSkeleton({ bars = 8 }: ChartSkeletonProps) {
  return (
    <div
      className="space-y-4 rounded-lg border border-border p-4"
      aria-busy="true"
      aria-label="Loading chart"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="flex h-[220px] items-end gap-2 pt-4">
        {Array.from({ length: bars }).map((_, idx) => (
          <Skeleton
            key={`bar-${idx}`}
            className="flex-1"
            style={{ height: `${35 + ((idx * 17) % 55)}%` }}
          />
        ))}
      </div>
    </div>
  );
}
