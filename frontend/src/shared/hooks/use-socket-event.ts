'use client';

import { useEffect, useRef } from 'react';
import { socketClient } from '@/infrastructure/websocket/socket.client';
import type {
  RealtimeEventName,
  RealtimeEventPayload,
} from '@/infrastructure/websocket/socket.events';

export function useSocketEvent<K extends RealtimeEventName>(
  event: K,
  handler: (payload: RealtimeEventPayload<K>) => void,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    return socketClient.on(event, (payload) => {
      handlerRef.current(payload);
    });
  }, [event]);
}
