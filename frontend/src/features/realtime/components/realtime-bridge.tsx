'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthAccessToken, useAuthStatus } from '@/features/auth/stores/auth.store';
import { socketClient } from '@/infrastructure/websocket/socket.client';
import type { RealtimeEventName } from '@/infrastructure/websocket/socket.events';
import { REALTIME_INVALIDATION_MAP } from '../realtime-map';
import { ReconnectBanner } from './reconnect-banner';

export function RealtimeBridge() {
  const queryClient = useQueryClient();
  const authStatus = useAuthStatus();
  const accessToken = useAuthAccessToken();

  useEffect(() => {
    if (authStatus === 'authenticated' && accessToken) {
      socketClient.connect(accessToken);
      return;
    }

    if (authStatus === 'anonymous') {
      socketClient.disconnect();
    }
  }, [authStatus, accessToken]);

  useEffect(() => {
    const cleanups: (() => void)[] = [];

    for (const [event, queryKeys] of Object.entries(REALTIME_INVALIDATION_MAP) as [
      RealtimeEventName,
      readonly (readonly string[])[],
    ][]) {
      cleanups.push(
        socketClient.on(event, () => {
          for (const queryKey of queryKeys) {
            void queryClient.invalidateQueries({ queryKey });
          }
        }),
      );
    }

    cleanups.push(
      socketClient.onReconnect(() => {
        void queryClient.refetchQueries({ type: 'active' });
      }),
    );

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [queryClient]);

  return <ReconnectBanner />;
}
