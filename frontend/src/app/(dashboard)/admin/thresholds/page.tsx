import { ThresholdEditor } from '@/features/admin/components/threshold-editor';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function AdminThresholdsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Threshold Profiles"
        description="Configure band cutoffs and stricter body-only thresholds."
      />
      <ThresholdEditor />
    </div>
  );
}
