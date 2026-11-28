import { RoleGuard } from '@/features/auth/components/role-guard';
import { EmptyState } from '@/shared/components/feedback/empty-state';

export default function StubPage() {
  return (
    <RoleGuard>
      <EmptyState title="Mobile Stream" description="Available after phase 25" />
    </RoleGuard>
  );
}
