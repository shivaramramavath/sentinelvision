'use client';

import { useEffect } from 'react';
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
  useEffect(() => {
    // Log structured error reference without exposing stack traces in the UI
    if (process.env.NODE_ENV !== 'production') {
      console.error('[SegmentError]', { digest: error.digest, message: error.message });
    }
  }, [error]);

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
      {error.digest ? (
        <p className="mt-2 font-mono text-xs text-muted-foreground">Reference: {error.digest}</p>
      ) : null}
      <div className="mt-6 flex items-center gap-3">
        <Button type="button" onClick={reset}>
          Retry
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}
