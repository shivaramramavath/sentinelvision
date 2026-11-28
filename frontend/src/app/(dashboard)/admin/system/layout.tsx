import { Suspense, type ReactNode } from 'react';
import { PageHeader } from '@/shared/components/layout/page-header';
import { TableSkeleton } from '@/shared/components/feedback/skeletons';

export default function AdminSystemLayout({
  children,
  system,
}: {
  children: ReactNode;
  system: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="System Administration"
        description="Infrastructure readiness probes and runtime service status."
      />
      <div className="space-y-6">
        <section aria-label="System overview">{children}</section>
        <section aria-label="Readiness probes">
          <Suspense fallback={<TableSkeleton rows={5} columns={3} />}>{system}</Suspense>
        </section>
      </div>
    </div>
  );
}
