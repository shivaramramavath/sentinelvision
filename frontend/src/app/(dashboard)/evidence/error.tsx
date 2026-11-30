'use client';

import { SegmentError, type SegmentErrorProps } from '@/shared/components/feedback/segment-error';

export default function EvidenceError({ error, reset }: SegmentErrorProps) {
  return <SegmentError error={error} reset={reset} />;
}
