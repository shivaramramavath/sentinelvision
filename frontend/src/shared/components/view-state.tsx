'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { ApiError } from '@/infrastructure/api/errors/api-error';
import { Button } from '@/shared/components/ui/button';

export interface ViewState<T> {
  status: 'loading' | 'empty' | 'error' | 'ready';
  data?: T;
  error?: ApiError | Error | null;
  retry?: () => void;
}

export interface ViewStateRendererProps<T> {
  state: ViewState<T>;
  loadingFallback?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyFallback?: ReactNode;
  children: (data: T) => ReactNode;
}

export function ViewStateRenderer<T>({
  state,
  loadingFallback,
  emptyTitle = 'Nothing to show yet',
  emptyDescription = 'Items will appear here once available.',
  emptyFallback,
  children,
}: ViewStateRendererProps<T>) {
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);

  if (state.status === 'loading') {
    return (
      <div aria-busy="true" data-view-state="loading">
        {loadingFallback ?? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-11 animate-pulse rounded-md border border-border bg-muted/40"
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (state.status === 'empty') {
    return (
      <div
        data-view-state="empty"
        className="rounded-lg border border-dashed border-border p-8 text-center"
      >
        {emptyFallback ?? (
          <>
            <p className="text-sm font-medium text-foreground">{emptyTitle}</p>
            <p className="mt-1 text-xs text-muted-foreground">{emptyDescription}</p>
          </>
        )}
      </div>
    );
  }

  if (state.status === 'error') {
    const handleRetry = () => {
      if (!state.retry || retrying) return;
      const delayMs = Math.min(8000, 300 * 2 ** attempt);
      setRetrying(true);
      setAttempt((a) => a + 1);
      window.setTimeout(() => {
        setRetrying(false);
        state.retry?.();
      }, delayMs);
    };

    return (
      <div
        role="alert"
        data-view-state="error"
        className="flex flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center"
      >
        <AlertTriangle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            {state.error?.message || 'Unable to load this section.'}
          </p>
        </div>
        {state.retry && (
          <Button
            type="button"
            variant="outline"
            onClick={handleRetry}
            disabled={retrying}
            className="min-h-[44px]"
          >
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            {retrying ? 'Retrying…' : 'Retry'}
          </Button>
        )}
      </div>
    );
  }

  return <div data-view-state="ready">{children(state.data as T)}</div>;
}
