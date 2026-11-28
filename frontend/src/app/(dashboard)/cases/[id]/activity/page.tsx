import { CaseActivityView } from '@/features/cases/components/case-activity-view';

export default async function CaseActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseActivityView caseId={id} />;
}
