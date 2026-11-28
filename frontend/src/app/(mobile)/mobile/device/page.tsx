import { RoleGuard } from '@/features/auth/components/role-guard';
import { DeviceStatusCard } from '@/features/mobile/components/device-status-card';

export default function MobileDevicePage() {
  return (
    <RoleGuard>
      <DeviceStatusCard />
    </RoleGuard>
  );
}
