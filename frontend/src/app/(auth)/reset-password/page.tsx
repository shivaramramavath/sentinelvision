import { Suspense } from 'react';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { FormSkeleton } from '@/shared/components/feedback/skeletons';

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<FormSkeleton fields={1} />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
