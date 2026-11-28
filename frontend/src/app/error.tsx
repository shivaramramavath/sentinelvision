'use client';

import { Button } from '@/shared/components/ui/button';

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center p-6 text-center">
      <h2 className="text-[20px] font-semibold text-foreground">Something went wrong</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {error.digest ? `Reference: ${error.digest}` : 'An unexpected error occurred.'}
      </p>
      <Button className="mt-4" variant="outline" onClick={reset}>
        Retry
      </Button>
    </div>
  );
}
