import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/components/login-form';
import { FormSkeleton } from '@/shared/components/feedback/skeletons';

export default function LoginPage() {
  return (
    <Suspense fallback={<FormSkeleton fields={2} />}>
      <LoginForm />
    </Suspense>
  );
}
