import { ModelMonitoringTab } from '@/features/admin/components/model-monitoring-tab';
import { TrainingRuns } from '@/features/admin/components/training-runs';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function AdminModelsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Models"
        description="Registered model versions, calibration drift, and reviewer precision monitoring."
      />
      <ModelMonitoringTab />
      <TrainingRuns />
    </div>
  );
}
