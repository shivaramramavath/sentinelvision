import { CardSkeleton } from '@/shared/components/feedback/skeletons';

export default function ProfileLoading() {
  return (
    <div className="mx-auto w-full max-w-[720px] space-y-6">
      <CardSkeleton />
      <CardSkeleton />
      <CardSkeleton />
    </div>
  );
}
