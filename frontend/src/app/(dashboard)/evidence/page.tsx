import { EvidenceBrowser } from '@/features/evidence/components/evidence-browser';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function EvidencePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence Browser"
        description="Inspect stored evidence assets and verify SHA-256 chain integrity."
      />
      <EvidenceBrowser />
    </div>
  );
}
