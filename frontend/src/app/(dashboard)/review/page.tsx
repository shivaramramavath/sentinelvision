import { ReviewWorkspace } from '@/features/reviews/components/review-workspace';

export default function ReviewPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Review Queue</h1>
        <p className="text-sm text-muted-foreground">
          Verify uncertain sightings and spot-check auto-verified results.
        </p>
      </div>
      <ReviewWorkspace />
    </div>
  );
}
