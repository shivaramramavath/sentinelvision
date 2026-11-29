import { Skeleton } from '@/shared/components/ui/skeleton';

export default function ReferencesLoading() {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <Skeleton className="aspect-square rounded-lg" />
      <Skeleton className="aspect-square rounded-lg" />
      <Skeleton className="aspect-square rounded-lg" />
      <Skeleton className="aspect-square rounded-lg" />
    </div>
  );
}
