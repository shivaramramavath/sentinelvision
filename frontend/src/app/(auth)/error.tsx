'use client';

import { SegmentError } from '@/shared/components/feedback/segment-error';

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <SegmentError
      error={error}
      reset={reset}
      title="Authentication error"
      description={error.message || 'An unexpected error occurred.'}
    />
  );
}
