import { ReviewWorkspace } from '@/features/reviews/components/review-workspace';

export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ candidateId: string }>;
}) {
  const { candidateId } = await params;
  return <ReviewWorkspace initialId={candidateId} />;
}
