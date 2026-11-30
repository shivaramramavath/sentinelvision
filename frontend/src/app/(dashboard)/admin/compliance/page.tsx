import { AccessReviewCard } from '@/features/admin/components/access-review-card';
import { DataRequestTable } from '@/features/admin/components/data-request-table';
import { RetentionForm } from '@/features/admin/components/retention-form';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function AdminCompliancePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance & Retention"
        description="Retention schedules, data-subject access/erasure requests, and monthly access reviews."
      />
      <RetentionForm />
      <DataRequestTable />
      <AccessReviewCard />
    </div>
  );
}
