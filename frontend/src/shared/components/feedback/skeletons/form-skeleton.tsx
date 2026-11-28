import { Skeleton } from '@/shared/components/ui/skeleton';

export interface FormSkeletonProps {
  fields?: number;
}

export function FormSkeleton({ fields = 4 }: FormSkeletonProps) {
  return (
    <div
      className="max-w-xl space-y-5 rounded-lg border border-border p-6"
      aria-busy="true"
      aria-label="Loading form"
    >
      {Array.from({ length: fields }).map((_, idx) => (
        <div key={`field-${idx}`} className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
      <div className="flex justify-end gap-2 pt-2">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-28" />
      </div>
    </div>
  );
}
