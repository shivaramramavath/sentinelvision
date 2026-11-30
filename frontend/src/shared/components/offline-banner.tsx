'use client';

import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { t } from '@/lib/i18n';

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(!window.navigator.onLine);
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-banner"
      className="flex items-center justify-center gap-2 border-b border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-medium text-foreground"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
      <span>{t('offline.banner')}</span>
    </div>
  );
}
