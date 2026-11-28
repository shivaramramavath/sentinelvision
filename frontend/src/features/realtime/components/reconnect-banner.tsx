'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useAuthStatus } from '@/features/auth/stores/auth.store';
import { socketClient, type SocketSnapshot } from '@/infrastructure/websocket/socket.client';
import { Button } from '@/shared/components/ui/button';

const SERVER_SNAPSHOT: SocketSnapshot = {
  status: 'disconnected',
  disconnectedSince: null,
};

const RECONNECT_BANNER_DELAY_MS = 10_000;

export function ReconnectBanner() {
  const authStatus = useAuthStatus();
  const snapshot = useSyncExternalStore(
    socketClient.subscribe,
    socketClient.getSnapshot,
    () => SERVER_SNAPSHOT,
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (
      authStatus !== 'authenticated' ||
      snapshot.status === 'connected' ||
      snapshot.disconnectedSince === null
    ) {
      setVisible(false);
      return;
    }

    const elapsed = Date.now() - snapshot.disconnectedSince;
    const remaining = Math.max(0, RECONNECT_BANNER_DELAY_MS - elapsed);

    const timer = window.setTimeout(() => {
      setVisible(true);
    }, remaining);

    return () => {
      window.clearTimeout(timer);
    };
  }, [authStatus, snapshot.status, snapshot.disconnectedSince]);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="alert"
      data-testid="realtime-reconnect-banner"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-900 shadow-lg backdrop-blur dark:text-amber-100"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>Realtime connection lost. Trying to reconnect…</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => socketClient.retry()}
        className="h-7 gap-1.5 px-2.5 text-xs"
      >
        <RefreshCw className="h-3 w-3" />
        Retry
      </Button>
    </div>
  );
}
