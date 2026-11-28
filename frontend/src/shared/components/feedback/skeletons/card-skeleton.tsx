import { Skeleton } from '@/shared/components/ui/skeleton';

export interface CardSkeletonProps {
  cards?: number;
  count?: number;
}

export function CardSkeleton({ cards, count }: CardSkeletonProps) {
  const total = cards ?? count ?? 6;
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading cards"
    >
      {Array.from({ length: total }).map((_, idx) => (
        <div key={`card-${idx}`} className="space-y-3 rounded-lg border border-border p-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export { CardSkeleton as CardGridSkeleton };
