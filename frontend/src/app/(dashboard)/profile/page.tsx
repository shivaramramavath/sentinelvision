import { PasswordForm } from '@/features/profile/components/password-form';
import { ProfileForm } from '@/features/profile/components/profile-form';
import { SessionsTable } from '@/features/profile/components/sessions-table';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function ProfilePage() {
  return (
    <div className="mx-auto w-full max-w-[720px] space-y-6">
      <PageHeader
        title="Profile"
        description="Manage your account details, password, and active sessions."
      />
      <ProfileForm />
      <PasswordForm />
      <SessionsTable />
    </div>
  );
}
