import { CasesListWorkspace } from '@/features/cases/components/cases-list-workspace';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function CasesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Cases"
        description="Missing-person cases, lifecycles, and active tracking."
      />
      <CasesListWorkspace />
    </div>
  );
}
