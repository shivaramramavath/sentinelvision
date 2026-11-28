import { CaseOverviewView } from '@/features/cases/components/case-overview-view';

export default async function CaseOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseOverviewView caseId={id} />;
}
