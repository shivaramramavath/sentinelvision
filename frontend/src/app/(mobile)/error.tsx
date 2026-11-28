'use client';

import { SegmentError } from '@/shared/components/feedback/segment-error';

export default function MobileError({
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
      title="Mobile view error"
      description={error.message || 'An unexpected error occurred.'}
    />
  );
}
