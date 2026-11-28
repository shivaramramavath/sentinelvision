import { Skeleton } from '@/shared/components/ui/skeleton';

export interface DetailSkeletonProps {
  rows?: number;
}

export function DetailSkeleton({ rows = 4 }: DetailSkeletonProps) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading detail">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={`meta-${idx}`} className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-4 w-44" />
          </div>
        ))}
      </div>
      <div className="space-y-3 rounded-lg border border-border p-4">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}
