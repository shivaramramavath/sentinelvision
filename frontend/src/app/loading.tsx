import { Skeleton } from '@/shared/components/ui/skeleton';

export default function RootLoading() {
  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-4 p-6">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-60 w-full" />
    </div>
  );
}
