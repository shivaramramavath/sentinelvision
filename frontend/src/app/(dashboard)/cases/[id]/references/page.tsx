import { ReferencesTabWorkspace } from '@/features/references/components/references-tab-workspace';

export default async function CaseReferencesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReferencesTabWorkspace caseId={id} />;
}
