import { RoleGuard } from '@/features/auth/components/role-guard';
import { MobileStreamView } from '@/features/mobile/components/mobile-stream-view';

export default function MobileStreamPage() {
  return (
    <RoleGuard>
      <MobileStreamView />
    </RoleGuard>
  );
}
