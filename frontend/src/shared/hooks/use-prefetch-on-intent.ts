'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useRef } from 'react';

export function usePrefetchOnIntent(href: string) {
  const router = useRouter();
  const prefetchedRef = useRef<string | null>(null);

  const prefetch = useCallback(() => {
    if (!href || prefetchedRef.current === href) return;
    prefetchedRef.current = href;
    router.prefetch(href);
  }, [href, router]);

  return {
    onMouseEnter: prefetch,
    onFocus: prefetch,
  };
}
