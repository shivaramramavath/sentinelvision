'use client';

import { useEffect, useState } from 'react';

const ANNOUNCE_EVENT = 'sv:live-announce';

export function announcePolite(message: string): void {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent<string>(ANNOUNCE_EVENT, { detail: message }));
}

export function LiveRegion({ message: propMessage }: { message?: string }) {
  const [message, setMessage] = useState(propMessage ?? '');

  useEffect(() => {
    if (propMessage !== undefined) {
      setMessage(propMessage);
    }
  }, [propMessage]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (typeof detail === 'string') {
        setMessage(detail);
      }
    };
    window.addEventListener(ANNOUNCE_EVENT, handler);
    return () => window.removeEventListener(ANNOUNCE_EVENT, handler);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
      data-testid="global-live-region"
    >
      {message}
    </div>
  );
}
