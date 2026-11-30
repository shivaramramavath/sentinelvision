import { JobsPanel } from '@/features/admin/components/jobs-panel';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function AdminJobsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Background Jobs"
        description="Scheduled cron jobs, write-behind flush, and manual triggers."
      />
      <JobsPanel />
    </div>
  );
}
