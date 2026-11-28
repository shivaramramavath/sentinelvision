import { Suspense } from 'react';
import { OAuthCallbackView } from '@/features/auth/components/oauth-callback-view';
import { FormSkeleton } from '@/shared/components/feedback/skeletons';

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<FormSkeleton fields={1} />}>
      <OAuthCallbackView />
    </Suspense>
  );
}
