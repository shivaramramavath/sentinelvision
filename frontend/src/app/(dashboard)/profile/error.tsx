'use client';

import { SegmentError } from '@/shared/components/feedback/segment-error';

export default function ProfileError({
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
      title="Unable to load profile"
      description={error.message || 'An unexpected error occurred.'}
    />
  );
}
