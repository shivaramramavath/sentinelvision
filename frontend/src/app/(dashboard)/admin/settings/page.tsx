import { SettingsForm } from '@/features/admin/components/settings-form';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        description="Retention policies, verification readiness, site timezone, and training defaults."
      />
      <SettingsForm />
    </div>
  );
}
