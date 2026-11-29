import { TrackingWorkspace } from '@/features/journeys/components/tracking-workspace';

export default async function TrackingPage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Journey Tracking</h1>
        <p className="text-sm text-muted-foreground">
          Reconstructed multi-camera path with day segments and playback.
        </p>
      </div>
      <TrackingWorkspace caseId={caseId} />
    </div>
  );
}
