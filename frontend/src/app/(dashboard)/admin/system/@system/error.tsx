'use client';

import { SegmentError, type SegmentErrorProps } from '@/shared/components/feedback/segment-error';

export default function SystemSlotError({ error, reset }: SegmentErrorProps) {
  return (
    <SegmentError
      error={error}
      reset={reset}
      title="Readiness probes unavailable"
      description="Could not load dependency readiness status. Retry to re-check backend services."
    />
  );
}
