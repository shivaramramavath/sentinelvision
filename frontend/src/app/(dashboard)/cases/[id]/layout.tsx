import type { ReactNode } from 'react';
import { CaseHeader } from '@/features/cases/components/case-header';
import { CaseTabs } from '@/features/cases/components/case-tabs';

export default async function CaseDetailLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="space-y-6">
      <CaseHeader caseId={id} />
      <CaseTabs caseId={id} />
      <div>{children}</div>
    </div>
  );
}
