'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';

export interface SegmentErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
}

export function SegmentError({
  error,
  reset,
  title = 'Something went wrong',
  description = 'An unexpected error occurred while loading this section. You can retry or return home.',
}: SegmentErrorProps) {
  const referenceId = useMemo(
    () =>
      error.digest ??
      `SV-${Math.abs(error.message.length * 7919)
        .toString(36)
        .toUpperCase()}`,
    [error.digest, error.message],
  );

  useEffect(() => {
    // Log structured error reference without exposing stack traces in the UI
    if (process.env.NODE_ENV !== 'production') {
      console.error('[SegmentError]', { referenceId, message: error.message });
    }
  }, [error, referenceId]);

  return (
    <div
      role="alert"
      className="mx-auto flex min-h-[280px] max-w-[480px] flex-col items-center justify-center px-6 py-10 text-center"
    >
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-[20px] font-semibold tracking-tight text-foreground">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      <p className="mt-2 font-mono text-xs text-muted-foreground" data-testid="error-reference-id">
        Reference: {referenceId}
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button type="button" onClick={reset} className="min-h-[44px]">
          Retry
        </Button>
        <Button type="button" variant="outline" asChild className="min-h-[44px]">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}
