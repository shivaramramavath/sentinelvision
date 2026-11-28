import { NewCaseWizard } from '@/features/cases/components/new-case-wizard';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function NewCasePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="New case"
        description="Create a missing-person case draft and add reference photos."
      />
      <NewCaseWizard />
    </div>
  );
}
