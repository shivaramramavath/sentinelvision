import { ReviewWorkspace } from '@/features/reviews/components/review-workspace';

export default async function ReviewQuickViewModal({
  params,
}: {
  params: Promise<{ candidateId: string }>;
}) {
  const { candidateId } = await params;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-border bg-card p-4 shadow-xl">
        <ReviewWorkspace initialId={candidateId} />
      </div>
    </div>
  );
}
