import { Suspense } from 'react';
import { VerifyEmailView } from '@/features/auth/components/verify-email-view';
import { FormSkeleton } from '@/shared/components/feedback/skeletons';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<FormSkeleton fields={1} />}>
      <VerifyEmailView />
    </Suspense>
  );
}
